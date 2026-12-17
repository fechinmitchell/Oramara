// oramara/frontend/src/pages/admin/Analysis.jsx
// Turf analysis: one list of every venue. The saved directory (golf courses, GAA, soccer and rugby clubs from
// OpenStreetMap), your own clubs and every saved analysis are joined, so each place is one row with its latest
// score. Click a row to see it on the map with its saved analyses, then open, analyse or print the report.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import L from '../../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { api } from '../../api.js';
import { COUNTIES, LEAD_TYPES, LEAD_STATUSES, PITCH_TYPES, labelFor } from '../../config/options.js';
import { TECH } from '../../config/brand.js';
import './analysis.css';
import './venues.css';
import Select from '../../components/Select.jsx';
import Loader from '../../components/Loader.jsx';
import TurfReport from '../../components/TurfReport.jsx';

const IRELAND = [53.4, -8.0];
const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Venues © OpenStreetMap contributors';

const TYPE_COLOUR = { golf: '#d9b25a', gaa: '#4fbf73', soccer: '#8fd3ff', rugby: '#f08a5d' };
const colourOf = (type) => TYPE_COLOUR[type] || '#c9c9c9';
const PAGE = 200;

const SHOW = [
  { value: '', label: 'Everything' },
  { value: 'analysed', label: 'Analysed' },
  { value: 'clubs', label: 'My clubs' },
  { value: 'new', label: 'Not analysed yet' }
];

const COURSE_KIND = { pitch_and_putt: 'Pitch and putt', '18_hole': '18 holes', '9_hole': '9 holes' };
const hectares = (m2) => (m2 ? `${(m2 / 10000).toFixed(m2 < 100000 ? 1 : 0)} ha` : null);
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const shortDate = (d) => new Date(d).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });
const sportLabel = (s) =>
  !s
    ? 'Pitch'
    : s
        .split(';')
        .map((x) => ({ gaelic_games: 'GAA', soccer: 'Soccer', rugby_union: 'Rugby', rugby: 'Rugby', football: 'Football', hurling: 'Hurling' }[x] || x.replace(/_/g, ' ')))
        .join(' and ');

// What the map already knows about a venue, in a few words
function mappedText(row) {
  const v = row.venue;
  if (!v) return row.lead?.lat ? 'Your own pin' : 'No map pin yet';
  const i = v.info || {};
  if (v.type === 'golf') {
    const bits = [];
    if (i.course_kind) bits.push(COURSE_KIND[i.course_kind] || i.course_kind.replace(/_/g, ' '));
    if (i.holes_mapped) bits.push(`${i.holes_mapped} holes mapped`);
    else if (i.greens_mapped) bits.push(`${i.greens_mapped} greens mapped`);
    else bits.push('Holes not mapped');
    return bits.join(' · ');
  }
  if (v.pitch_count) return `${v.pitch_count} pitch${v.pitch_count === 1 ? '' : 'es'} mapped`;
  return v.has_outline ? 'Grounds mapped' : 'Pin only';
}

// ---------- Sorting ----------
// Click a column heading to sort by it; click again to reverse. Text sorts A to Z first,
// scores and dates sort highest and newest first. Empty values always go to the bottom.
const collator = new Intl.Collator('en-IE', { sensitivity: 'base', numeric: true });

function sortRows(rows, { key, dir }, getters) {
  const get = getters[key];
  if (!get) return rows;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    const xEmpty = x === null || x === undefined || x === '';
    const yEmpty = y === null || y === undefined || y === '';
    if (xEmpty || yEmpty) return xEmpty === yEmpty ? 0 : xEmpty ? 1 : -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
    return dir === 'asc' ? c : -c;
  });
}

function SortTh({ label, col, sort, setSort, numeric = false }) {
  const active = sort.key === col;
  const next = () => setSort(active ? { key: col, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key: col, dir: numeric ? 'desc' : 'asc' });
  return (
    <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={`sort-th ${active ? 'active' : ''}`} onClick={next}>
        {label}
        <span className="sort-arrow" aria-hidden="true">{active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

// ---------- Joining the directory, the clubs and the saved analyses ----------

function buildRows(venues, leads, saved, courses) {
  const byLead = new Map();
  const addAnalysis = (leadId, item) => {
    if (!byLead.has(leadId)) byLead.set(leadId, []);
    byLead.get(leadId).push(item);
  };
  for (const a of saved) {
    addAnalysis(a.lead_id ?? `none-${a.id}`, {
      kind: 'pitch', id: a.id, score: a.score, date: a.created_at,
      label: a.label || labelFor(PITCH_TYPES, a.pitch_type),
      open: `/admin/analysis/${a.lead_id}?report=${a.id}`, report: `/admin/report/${a.id}`,
      orphan: !a.lead_id, leadName: a.lead_name, county: a.lead_county, type: a.lead_type
    });
  }
  for (const c of courses) {
    addAnalysis(c.lead_id ?? `none-c${c.id}`, {
      kind: 'course', id: c.id, score: c.score, date: c.created_at,
      label: `Whole course, ${c.holes_measured || 0} holes`,
      open: `/admin/course/${c.lead_id}?course=${c.id}`, report: `/admin/course-report/${c.id}`,
      orphan: !c.lead_id, leadName: c.lead_name, county: c.lead_county, type: 'golf'
    });
  }
  for (const list of byLead.values()) list.sort((a, b) => new Date(b.date) - new Date(a.date));

  const leadById = new Map(leads.map((l) => [l.id, l]));
  const usedLeads = new Set();
  const rows = [];
  const finish = (row) => {
    const analyses = row.lead ? byLead.get(row.lead.id) || [] : [];
    const info = row.venue?.info || {};
    const words = [row.name, info.other_names?.join(' '), info.name_ga, info.address, row.lead?.name, row.lead?.address, row.lead?.contact_name];
    rows.push({ ...row, analyses, latest: analyses[0] || null, search: plain(words.filter(Boolean).join(' ')) });
  };

  for (const v of venues) {
    const lead = v.lead_id ? leadById.get(v.lead_id) || { id: v.lead_id, status: v.lead_status } : null;
    if (lead) usedLeads.add(lead.id);
    finish({
      key: `v${v.id}`, venue: v, lead, name: v.name, type: v.type, county: v.county, lat: v.lat, lon: v.lon,
      sub: [v.info?.address, v.info?.other_names?.length ? `Also ${v.info.other_names.join(', ')}` : null].filter(Boolean).join(' · ')
    });
  }
  // Clubs added by hand or from older searches are matched to their directory entry by name or place
  const free = new Map();
  for (const r of rows) if (!r.lead) free.set(r.key, r);
  for (const l of leads) {
    if (usedLeads.has(l.id)) continue;
    const match = [...free.values()].find((r) => r.type === l.type && sameClub(r, l));
    if (match) {
      usedLeads.add(l.id);
      free.delete(match.key);
      const analyses = byLead.get(l.id) || [];
      Object.assign(match, { lead: l, analyses, latest: analyses[0] || null, search: `${match.search} ${plain(l.name)}` });
    }
  }
  for (const l of leads) {
    if (usedLeads.has(l.id)) continue;
    finish({ key: `l${l.id}`, venue: null, lead: l, name: l.name, type: l.type, county: l.county, lat: l.lat, lon: l.lon, sub: l.address || '' });
  }
  // Analyses saved without a club still get a row so nothing goes missing
  for (const [key, list] of byLead) {
    if (!String(key).startsWith('none-')) continue;
    const a = list[0];
    rows.push({
      key: `a${key}`, venue: null, lead: null, name: a.leadName || a.label || 'Analysis with no club', type: a.type || 'other',
      county: a.county || '', lat: null, lon: null, sub: 'Saved without a club', analyses: list, latest: a, search: plain(a.label)
    });
  }
  return rows;
}

const nameKey = (s) => plain(s).replace(/[^a-z0-9]/g, '');
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));

function sameClub(row, lead) {
  if (nameKey(row.name) === nameKey(lead.name) && (!lead.county || lead.county === row.county)) return true;
  return Boolean(lead.lat && lead.lon && row.lat && metres([row.lat, row.lon], [lead.lat, lead.lon]) < 150);
}

export default function Analysis() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Old links to the Saved analyses tab land on the analysed list
  const show = params.get('tab') === 'saved' ? 'analysed' : SHOW.some((s) => s.value === params.get('show')) ? params.get('show') : '';
  const setShow = (value) => {
    setParams(value ? { show: value } : {});
    // The analysed list reads best newest first, the rest A to Z
    setSort(value === 'analysed' ? { key: 'date', dir: 'desc' } : { key: 'name', dir: 'asc' });
  };

  const [venues, setVenues] = useState([]);
  const [leads, setLeads] = useState([]);
  const [saved, setSaved] = useState([]);
  const [courses, setCourses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [county, setCounty] = useState('');
  const [sort, setSort] = useState(show === 'analysed' ? { key: 'date', dir: 'desc' } : { key: 'name', dir: 'asc' });
  const [limit, setLimit] = useState(PAGE);
  const [selectedKey, setSelectedKey] = useState(null);
  const [detail, setDetail] = useState(null); // full venue: outline and pitches
  const [busy, setBusy] = useState(false);
  const [viewId, setViewId] = useState(null); // the saved pitch analysis shown in the dashboard under the list

  const mapEl = useRef(null);
  const map = useRef(null);
  const dotsLayer = useRef(null);
  const shapeLayer = useRef(null);

  // Everything is loaded once and searched here, so typing is instant
  useEffect(() => {
    const soft = (p) => p.catch(() => []);
    Promise.all([soft(api('/venues')), api('/leads'), soft(api('/analyses')), soft(api('/courses')), api('/venues/summary').catch(() => null)])
      .then(([v, l, a, c, s]) => {
        setVenues(v);
        setLeads(l);
        setSaved(a);
        setCourses(c);
        setSummary(s);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(() => buildRows(venues, leads, saved, courses), [venues, leads, saved, courses]);
  const counts = useMemo(() => ({ analysed: rows.filter((r) => r.latest).length, clubs: rows.filter((r) => r.lead).length }), [rows]);

  const filtered = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const list = rows.filter(
      (r) =>
        (!type || r.type === type) &&
        (!county || r.county === county) &&
        (show !== 'analysed' || r.latest) &&
        (show !== 'clubs' || r.lead) &&
        (show !== 'new' || !r.latest) &&
        words.every((w) => r.search.includes(w))
    );
    return sortRows(list, sort, {
      name: (r) => r.name,
      type: (r) => labelFor(LEAD_TYPES, r.type),
      county: (r) => r.county,
      score: (r) => r.latest?.score ?? null,
      date: (r) => (r.latest ? new Date(r.latest.date).getTime() : null)
    });
  }, [rows, q, type, county, show, sort]);

  useEffect(() => setLimit(PAGE), [q, type, county, show, sort]);

  const selected = useMemo(() => rows.find((r) => r.key === selectedKey) || null, [rows, selectedKey]);
  const selectedVenueId = selected?.venue?.id;
  // The dashboard shows the picked analysis, or the club's latest pitch analysis
  const pitchAnalyses = (selected?.analyses || []).filter((a) => a.kind === 'pitch');
  const dashboard = pitchAnalyses.find((a) => a.id === viewId) || pitchAnalyses[0] || null;
  // From a row in the list: pick the club and show its latest pitch analysis under the list. A whole golf course has
  // its own page, so that opens instead.
  const openDashboard = (r) => {
    if (r.latest.kind !== 'pitch') return navigate(r.latest.open);
    setSelectedKey(r.key);
    showDashboard(r.latest.id);
  };
  const showDashboard = (id) => {
    setViewId(id);
    setTimeout(() => document.getElementById('turf-dashboard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Outline and pitches of the picked venue
  useEffect(() => {
    setDetail(null);
    if (!selectedVenueId) return;
    let live = true;
    api(`/venues/${selectedVenueId}`).then((d) => live && setDetail(d)).catch((err) => setError(err.message));
    return () => {
      live = false;
    };
  }, [selectedVenueId]);

  // Map, made once. Canvas keeps thousands of dots quick.
  useEffect(() => {
    if (map.current) return;
    const m = L.map(mapEl.current, { zoomControl: true, maxZoom: 20, rotateControl: false, preferCanvas: true }).setView(IRELAND, 7);
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    dotsLayer.current = L.layerGroup().addTo(m);
    shapeLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // A dot for every row in the list: a gold ring when it has been analysed
  useEffect(() => {
    const layer = dotsLayer.current;
    if (!layer) return;
    layer.clearLayers();
    const placed = filtered.filter((r) => r.lat && r.lon);
    for (const r of placed) {
      const picked = r.key === selectedKey;
      L.circleMarker([r.lat, r.lon], {
        radius: picked ? 8 : r.latest ? 6 : 5,
        color: r.latest ? '#b8862b' : '#ffffff',
        weight: picked ? 3 : r.latest ? 2.5 : 1.5,
        fillColor: colourOf(r.type),
        fillOpacity: 0.95
      })
        .bindTooltip(`${r.name}${r.latest ? ` · ${r.latest.score ?? '·'}` : ''}`)
        .on('click', () => setSelectedKey(r.key))
        .addTo(layer);
    }
    if (!selectedKey && placed.length) map.current.fitBounds(L.latLngBounds(placed.map((r) => [r.lat, r.lon])).pad(0.1), { maxZoom: 15 });
  }, [filtered, selectedKey]);

  // Zoom to the picked venue: its grounds and pitches when the directory has them, else its pin
  useEffect(() => {
    const layer = shapeLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!selected) return;
    const shapes = [];
    if (detail && detail.id === selected.venue?.id) {
      for (const ring of detail.outline || []) shapes.push(L.polygon(ring, { color: colourOf(detail.type), weight: 2, fillOpacity: 0.08 }).addTo(layer));
      for (const p of detail.pitches || []) {
        shapes.push(
          L.polygon(p.coords, { color: '#ffffff', weight: 2, dashArray: '4 4', fillOpacity: 0.12 })
            .bindTooltip(`${p.name || sportLabel(p.sport)} · ${hectares(p.area_m2)}`)
            .addTo(layer)
        );
      }
    }
    if (shapes.length) map.current.fitBounds(L.featureGroup(shapes).getBounds().pad(0.15), { maxZoom: 18 });
    else if (selected.lat && selected.lon) map.current.setView([selected.lat, selected.lon], 17);
  }, [selected, detail]);

  // Opens the analysis page, making the club a lead first if it only lives in the directory
  async function analyse(row) {
    setBusy(true);
    setError('');
    try {
      let leadId = row.lead?.id;
      if (!leadId && row.venue) leadId = (await api(`/venues/${row.venue.id}/lead`, { method: 'POST' })).lead.id;
      navigate(row.type === 'golf' ? `/admin/course/${leadId}` : `/admin/analysis/${leadId}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const loadedNames = (summary?.counties || []).map((c) => c.county);
  const shown = filtered.slice(0, limit);

  return (
    <div>
      <div className="page-head">
        <h1>
          Turf analysis <span className="page-byline">by {TECH.name}</span>
        </h1>
      </div>

      <div className="tabs">
        {SHOW.map((s) => (
          <button key={s.value} className={show === s.value ? 'active' : ''} onClick={() => setShow(s.value)}>
            {s.label}
            {s.value === 'analysed' && counts.analysed ? <span className="tab-count">{counts.analysed}</span> : null}
            {s.value === 'clubs' && counts.clubs ? <span className="tab-count">{counts.clubs}</span> : null}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="filters">
        <input placeholder="Search any club or course by name or town" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <Select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {LEAD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <Select value={county} onChange={(e) => setCounty(e.target.value)}>
          <option value="">All counties</option>
          {COUNTIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <span className="muted small">{loading ? <Loader size="inline" label="Loading" /> : `${filtered.length.toLocaleString('en-IE')} ${filtered.length === 1 ? 'place' : 'places'}`}</span>
      </div>

      <div className="venues-grid">
        <div className="table-wrap venues-list">
          <table className="table table-cards">
            <thead>
              <tr>
                <SortTh label="Name" col="name" sort={sort} setSort={setSort} />
                <SortTh label="Type" col="type" sort={sort} setSort={setSort} />
                <SortTh label="County" col="county" sort={sort} setSort={setSort} />
                <SortTh label="Turf health" col="score" sort={sort} setSort={setSort} numeric />
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.key} className={r.key === selectedKey ? 'picked' : ''} onClick={() => setSelectedKey(r.key)}>
                  <td className="card-title">
                    <span className="venue-dot" style={{ background: colourOf(r.type) }} />
                    {r.name}
                    {r.lead && <span className="tag">{labelFor(LEAD_STATUSES, r.lead.status) || 'Lead'}</span>}
                    <div className="muted small">{r.sub || mappedText(r)}</div>
                  </td>
                  <td data-label="Type">{labelFor(LEAD_TYPES, r.type)}</td>
                  <td data-label="County">{r.county}</td>
                  <td data-label="Turf health" onClick={(e) => e.stopPropagation()}>
                    {r.latest ? (
                      r.latest.orphan ? (
                        <span className="venue-score"><b>{r.latest.score ?? '·'}</b> <span className="muted small">{shortDate(r.latest.date)}</span></span>
                      ) : (
                        <Link to={r.latest.open} className="venue-score" title="Open the latest analysis">
                          <b>{r.latest.score ?? '·'}</b> <span className="muted small">{shortDate(r.latest.date)}</span>
                        </Link>
                      )
                    ) : (
                      <span className="muted small">Not analysed</span>
                    )}
                  </td>
                  <td className="card-actions" style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    {r.latest ? (
                      <>
                        <button className="btn btn-small" onClick={() => openDashboard(r)}>Open dashboard</button>{' '}
                        <Link className="btn btn-ghost btn-small" to={r.latest.report}>Open report</Link>
                      </>
                    ) : r.venue || r.lead ? (
                      <button className="btn btn-small" disabled={busy} onClick={() => analyse(r)}>
                        {r.type === 'golf' ? 'Analyse course' : 'Analyse'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={5} className="muted">
                    {loading ? <Loader label="Loading every club and course" /> : 'Nothing matches. Try part of the name, or clear the filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filtered.length > limit && (
            <p className="venues-more">
              <button className="btn btn-ghost btn-small" onClick={() => setLimit((n) => n + PAGE)}>
                Show more ({(filtered.length - limit).toLocaleString('en-IE')} left)
              </button>
            </p>
          )}
        </div>

        <div className="venues-side">
          <div className="venues-map" ref={mapEl} />
          {selected ? (
            <VenueCard
              row={selected}
              detail={detail && detail.id === selectedVenueId ? detail : null}
              busy={busy}
              onAnalyse={() => analyse(selected)}
              shownId={dashboard?.id}
              onShow={showDashboard}
            />
          ) : (
            <p className="muted small venue-card">Pick a club or course in the list or on the map to see its grounds, its pitches and every saved analysis.</p>
          )}
          <p className="muted small venues-intro">
            {loadedNames.length
              ? `Directory from OpenStreetMap: County ${loadedNames.join(', ').replace(/, ([^,]*)$/, ' and $1')} so far, with more counties added one at a time. Clubs you add yourself in Leads show here too.`
              : 'Clubs you add in Leads show here. The OpenStreetMap directory loads when the server starts.'}
          </p>
        </div>
      </div>

      {dashboard && <TurfDashboard key={dashboard.id} item={dashboard} clubName={selected.name} />}
    </div>
  );
}

// The full report dashboard for one saved pitch analysis, right under the list: scores, the pitch month by month,
// rain, ground and air near the pitch, the weakest months and the care programme
function TurfDashboard({ item, clubName }) {
  const [data, setData] = useState(null);
  const [sat, setSat] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    api(`/analyses/${item.id}`).then((d) => live && setData(d)).catch((err) => live && setError(err.message));
    api(`/analyses/${item.id}/satellite`).then((d) => live && setSat(d)).catch(() => live && setSat({ months: [] }));
    return () => {
      live = false;
    };
  }, [item.id]);

  return (
    <section className="turf-dashboard" id="turf-dashboard">
      <div className="turf-dashboard-head">
        <div>
          <span className="turf-dashboard-eyebrow">Report dashboard</span>
          <h2>{clubName}</h2>
          <p className="muted small">{item.label} · {shortDate(item.date)}</p>
        </div>
        <div className="row-buttons">
          <Link className="btn btn-small" to={item.open}>Open on the map</Link>
          <Link className="btn btn-gold btn-small" to={item.report}>Printable report</Link>
        </div>
      </div>
      {error ? (
        <p className="error">{error}</p>
      ) : !data ? (
        <Loader label="Loading the report dashboard" />
      ) : (
        <TurfReport
          data={data}
          months={sat?.months || []}
          period={data.analysis.imagery?.period || 12}
          loadMonth={(month) => api(`/analyses/${item.id}/satellite/${month}`)}
          loadContext={() => api(`/analyses/${item.id}/context`)}
        />
      )}
    </section>
  );
}

function VenueCard({ row, detail, busy, onAnalyse, shownId, onShow }) {
  const info = { ...(row.venue?.info || {}), ...(detail?.info || {}) };
  const lead = row.lead || {};
  const websiteRaw = info.website || lead.website;
  const website = websiteRaw ? (/^https?:\/\//.test(websiteRaw) ? websiteRaw : `https://${websiteRaw}`) : null;
  const phone = info.phone || lead.phone;
  const email = info.email || lead.email;
  const address = [info.address || lead.address, info.postcode].filter(Boolean).join(', ');

  return (
    <div className="venue-card">
      <h3>{row.name}</h3>
      <p className="muted small">
        {labelFor(LEAD_TYPES, row.type)}
        {row.county ? ` · County ${row.county}` : ''}
        {row.lead?.status ? ` · Lead: ${labelFor(LEAD_STATUSES, row.lead.status)}` : ''}
      </p>

      {row.analyses.length > 0 && (
        <div className="venue-analyses">
          <h4>Saved analyses</h4>
          <ul>
            {row.analyses.map((a) => (
              <li key={`${a.kind}${a.id}`}>
                <span className="saved-score">{a.score ?? '·'}</span>
                <span className="venue-analysis-label">
                  {a.label}
                  <span className="muted small"> · {shortDate(a.date)}</span>
                </span>
                {a.kind === 'pitch' && (
                  <button type="button" className={`btn btn-small ${shownId === a.id ? '' : 'btn-ghost'}`} onClick={() => onShow(a.id)}>
                    Dashboard
                  </button>
                )}
                {!a.orphan && <Link className="btn btn-ghost btn-small" to={a.open}>Open</Link>}
                <Link className="btn btn-ghost btn-small" to={a.report}>Report</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl>
        {info.other_names?.length ? (<><dt>Also mapped as</dt><dd>{info.other_names.join(', ')}</dd></>) : null}
        {info.name_ga && (<><dt>Irish name</dt><dd>{info.name_ga}</dd></>)}
        {lead.contact_name && (<><dt>Contact</dt><dd>{lead.contact_name}</dd></>)}
        {address && (<><dt>Address</dt><dd>{address}</dd></>)}
        {detail?.area_m2 ? (<><dt>Grounds</dt><dd>{hectares(detail.area_m2)}</dd></>) : null}
        {row.type === 'golf' && row.venue ? (
          <>
            <dt>Holes</dt>
            <dd>
              {info.holes_mapped ? `${info.holes_mapped} hole lines` : 'No hole lines'}
              {info.greens_mapped ? `, ${info.greens_mapped} greens` : ''} on the map
              {info.course_kind ? ` · ${COURSE_KIND[info.course_kind] || info.course_kind}` : ''}
            </dd>
          </>
        ) : row.venue ? (
          <>
            <dt>Pitches</dt>
            <dd>
              {detail?.pitches?.length
                ? detail.pitches.map((p) => `${sportLabel(p.sport)} ${hectares(p.area_m2)}${p.surface ? ` (${p.surface.replace(/_/g, ' ')})` : ''}`).join(', ')
                : detail
                  ? 'None mapped yet: draw the pitch on the analysis page'
                  : <Loader size="inline" label="Loading" />}
            </dd>
          </>
        ) : row.lead ? (
          <>
            <dt>Map</dt>
            <dd>{row.lat ? 'Your own pin, not in the directory' : 'No map pin yet: add one on the analysis page'}</dd>
          </>
        ) : null}
        {info.floodlit === 'yes' && (<><dt>Lights</dt><dd>Floodlit</dd></>)}
        {info.capacity && (<><dt>Capacity</dt><dd>{Number(info.capacity).toLocaleString('en-IE')}</dd></>)}
        {website && (<><dt>Website</dt><dd><a href={website} target="_blank" rel="noreferrer">{website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></dd></>)}
        {phone && (<><dt>Phone</dt><dd><a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></dd></>)}
        {email && (<><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></>)}
        {info.wikipedia && (
          <>
            <dt>Wikipedia</dt>
            <dd>
              <a href={`https://${info.wikipedia.split(':')[0]}.wikipedia.org/wiki/${encodeURIComponent(info.wikipedia.split(':').slice(1).join(':'))}`} target="_blank" rel="noreferrer">
                {info.wikipedia.split(':').slice(1).join(':')}
              </a>
            </dd>
          </>
        )}
      </dl>

      <div className="venue-actions">
        {(row.venue || row.lead) && (
          <button className={`btn btn-small ${row.analyses.length ? 'btn-ghost' : ''}`} disabled={busy} onClick={onAnalyse}>
            {busy ? 'Opening' : row.analyses.length ? 'New analysis' : row.type === 'golf' ? 'Analyse course' : 'Analyse'}
          </button>
        )}
        {row.lead && <Link className="btn btn-ghost btn-small" to={`/admin/club/${row.lead.id}`}>Contacts and portal</Link>}
        {row.venue && (
          <a className="btn btn-ghost btn-small" href={`https://www.openstreetmap.org/${row.venue.osm_id}`} target="_blank" rel="noreferrer" title="Fix or add details on OpenStreetMap">
            Map source
          </a>
        )}
      </div>
      {row.venue && <p className="muted small venue-credit">© OpenStreetMap contributors, ODbL. Details are what local mappers have added, so check them before a meeting.</p>}
    </div>
  );
}
