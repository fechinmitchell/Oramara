// oramara/frontend/src/pages/admin/VenueDirectory.jsx
// Directory tab of Turf analysis: every golf course, GAA, soccer and rugby club saved from OpenStreetMap,
// one county at a time. Search it, see a venue's grounds and pitches on the map, then analyse it in one click.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from '../../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { api } from '../../api.js';
import './venues.css';

const IRELAND = [53.4, -8.0];
const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Venues © OpenStreetMap contributors';

export const VENUE_TYPES = [
  { value: 'golf', label: 'Golf course', plural: 'golf courses', colour: '#d9b25a' },
  { value: 'gaa', label: 'GAA club', plural: 'GAA clubs', colour: '#4fbf73' },
  { value: 'soccer', label: 'Soccer club', plural: 'soccer clubs', colour: '#8fd3ff' },
  { value: 'rugby', label: 'Rugby club', plural: 'rugby clubs', colour: '#f08a5d' }
];
const typeOf = (v) => VENUE_TYPES.find((t) => t.value === v) || VENUE_TYPES[0];

const hectares = (m2) => (m2 ? `${(m2 / 10000).toFixed(m2 < 100000 ? 1 : 0)} ha` : null);
const COURSE_KIND = { pitch_and_putt: 'Pitch and putt', '18_hole': '18 holes', '9_hole': '9 holes' };
const sportLabel = (s) =>
  !s ? 'Sport not mapped' : s.split(';').map((x) => ({ gaelic_games: 'GAA', soccer: 'Soccer', rugby_union: 'Rugby', rugby: 'Rugby', football: 'Football', hurling: 'Hurling' }[x] || x.replace(/_/g, ' '))).join(' and ');

function details(v) {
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

export default function VenueDirectory() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [county, setCounty] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [venue, setVenue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const mapEl = useRef(null);
  const map = useRef(null);
  const dotsLayer = useRef(null);
  const shapeLayer = useRef(null);

  useEffect(() => {
    api('/venues/summary').then(setSummary).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (type) p.set('type', type);
    if (county) p.set('county', county);
    const t = setTimeout(() => {
      setLoading(true);
      api(`/venues?${p}`)
        .then(setRows)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, type, county]);

  // Full details of the picked venue: outline and pitches
  useEffect(() => {
    if (!selectedId) return setVenue(null);
    api(`/venues/${selectedId}`).then(setVenue).catch((err) => setError(err.message));
  }, [selectedId]);

  // Map, made once
  useEffect(() => {
    if (map.current) return;
    const m = L.map(mapEl.current, { zoomControl: true, maxZoom: 20, rotateControl: false }).setView(IRELAND, 7);
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    dotsLayer.current = L.layerGroup().addTo(m);
    shapeLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // A dot for every venue in the list
  useEffect(() => {
    const layer = dotsLayer.current;
    if (!layer) return;
    layer.clearLayers();
    for (const v of rows) {
      L.circleMarker([v.lat, v.lon], {
        radius: v.id === selectedId ? 8 : 5,
        color: '#ffffff',
        weight: v.id === selectedId ? 3 : 1.5,
        fillColor: typeOf(v.type).colour,
        fillOpacity: 0.95
      })
        .bindTooltip(`${v.name} · ${typeOf(v.type).label}`)
        .on('click', () => setSelectedId(v.id))
        .addTo(layer);
    }
    if (!selectedId && rows.length) {
      const bounds = L.latLngBounds(rows.map((v) => [v.lat, v.lon]));
      map.current.fitBounds(bounds.pad(0.1), { maxZoom: 15 });
    }
  }, [rows, selectedId]);

  // Grounds outline and pitches of the picked venue
  useEffect(() => {
    const layer = shapeLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!venue) return;
    const colour = typeOf(venue.type).colour;
    const shapes = [];
    for (const ring of venue.outline || []) shapes.push(L.polygon(ring, { color: colour, weight: 2, fillOpacity: 0.08 }).addTo(layer));
    for (const p of venue.pitches || []) {
      shapes.push(
        L.polygon(p.coords, { color: '#ffffff', weight: 2, dashArray: '4 4', fillOpacity: 0.12 })
          .bindTooltip(`${p.name || 'Pitch'} · ${sportLabel(p.sport)} · ${hectares(p.area_m2)}`)
          .addTo(layer)
      );
    }
    if (shapes.length) map.current.fitBounds(L.featureGroup(shapes).getBounds().pad(0.15), { maxZoom: 18 });
    else map.current.setView([venue.lat, venue.lon], 17);
  }, [venue]);

  const loaded = summary?.counties || [];
  const loadedSet = useMemo(() => new Set(loaded.map((c) => c.county)), [loaded]);
  const totals = useMemo(() => {
    const t = { golf: 0, gaa: 0, soccer: 0, rugby: 0 };
    for (const c of loaded) for (const k of Object.keys(t)) t[k] += c.counts?.[k] || 0;
    return t;
  }, [loaded]);

  async function analyse(v) {
    setBusy(true);
    setError('');
    try {
      const { lead } = await api(`/venues/${v.id}/lead`, { method: 'POST' });
      navigate(v.type === 'golf' ? `/admin/course/${lead.id}` : `/admin/analysis/${lead.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const info = venue?.info || {};
  const website = info.website && /^https?:\/\//.test(info.website) ? info.website : info.website ? `https://${info.website}` : null;

  return (
    <div className="venues">
      <p className="muted small venues-intro">
        {loaded.length ? (
          <>
            {loaded.length === 1 ? `County ${loaded[0].county} is` : `${loaded.length} counties are`} saved so far:{' '}
            {VENUE_TYPES.map((t) => `${totals[t.value]} ${t.plural}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.
            Map data from OpenStreetMap{loaded[0]?.osm_date ? `, ${new Date(loaded[0].osm_date).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.
          </>
        ) : summary ? (
          'No counties saved yet. They load when the server starts.'
        ) : (
          'Loading the directory'
        )}
      </p>

      {error && <p className="error">{error}</p>}

      <div className="filters">
        <input placeholder="Search by name, other name or town" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Golf, GAA, soccer and rugby</option>
          {VENUE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}s</option>)}
        </select>
        <select value={county} onChange={(e) => setCounty(e.target.value)}>
          <option value="">All saved counties</option>
          {(summary?.all || []).map((c) => (
            <option key={c} value={c} disabled={!loadedSet.has(c)}>
              {c}{loadedSet.has(c) ? '' : ' (not saved yet)'}
            </option>
          ))}
        </select>
      </div>

      <div className="venues-grid">
        <div className="table-wrap venues-list">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>What is mapped</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} className={v.id === selectedId ? 'picked' : ''} onClick={() => setSelectedId(v.id)}>
                  <td>
                    <span className="venue-dot" style={{ background: typeOf(v.type).colour }} />
                    {v.name}
                    {v.lead_id && <span className="tag">Lead</span>}
                    <div className="muted small">
                      {[v.info?.address, county ? null : v.county].filter(Boolean).join(' · ')}
                    </div>
                  </td>
                  <td>{typeOf(v.type).label}</td>
                  <td className="small">{details(v)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      className="btn btn-small"
                      disabled={busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        analyse(v);
                      }}
                    >
                      {v.type === 'golf' ? 'Analyse course' : 'Analyse'}
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={4} className="muted">{loading ? 'Searching' : 'Nothing matches. Try part of the name, or another county.'}</td>
                </tr>
              )}
            </tbody>
          </table>
          {rows.length === 500 && <p className="muted small venues-more">Showing the first 500. Pick a county or type to narrow it down.</p>}
        </div>

        <div className="venues-side">
          <div className="venues-map" ref={mapEl} />
          {venue ? (
            <div className="venue-card">
              <h3>{venue.name}</h3>
              <p className="muted small">
                {typeOf(venue.type).label} · County {venue.county}
                {info.other_names?.length ? ` · Also mapped as ${info.other_names.join(', ')}` : ''}
              </p>
              <dl>
                {info.name_ga && (<><dt>Irish name</dt><dd>{info.name_ga}</dd></>)}
                {(info.address || info.postcode) && (<><dt>Address</dt><dd>{[info.address, info.postcode].filter(Boolean).join(', ')}</dd></>)}
                {venue.area_m2 ? (<><dt>Grounds</dt><dd>{hectares(venue.area_m2)}</dd></>) : null}
                {venue.type === 'golf' ? (
                  <>
                    <dt>Holes</dt>
                    <dd>
                      {info.holes_mapped ? `${info.holes_mapped} hole lines` : 'No hole lines'}
                      {info.greens_mapped ? `, ${info.greens_mapped} greens` : ''} on the map
                      {info.course_kind ? ` · ${COURSE_KIND[info.course_kind] || info.course_kind}` : ''}
                    </dd>
                    {info.par && (<><dt>Par</dt><dd>{info.par}</dd></>)}
                  </>
                ) : (
                  <>
                    <dt>Pitches</dt>
                    <dd>
                      {venue.pitches?.length
                        ? venue.pitches.map((p) => `${sportLabel(p.sport)} ${hectares(p.area_m2)}${p.surface ? ` (${p.surface.replace(/_/g, ' ')})` : ''}`).join(', ')
                        : 'None mapped yet: draw the pitch on the analysis page'}
                    </dd>
                  </>
                )}
                {info.floodlit === 'yes' && (<><dt>Lights</dt><dd>Floodlit</dd></>)}
                {info.capacity && (<><dt>Capacity</dt><dd>{Number(info.capacity).toLocaleString('en-IE')}</dd></>)}
                {website && (<><dt>Website</dt><dd><a href={website} target="_blank" rel="noreferrer">{website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></dd></>)}
                {info.phone && (<><dt>Phone</dt><dd><a href={`tel:${info.phone.replace(/\s/g, '')}`}>{info.phone}</a></dd></>)}
                {info.email && (<><dt>Email</dt><dd><a href={`mailto:${info.email}`}>{info.email}</a></dd></>)}
                {info.facebook && (<><dt>Facebook</dt><dd><a href={/^https?:/.test(info.facebook) ? info.facebook : `https://facebook.com/${info.facebook}`} target="_blank" rel="noreferrer">Page</a></dd></>)}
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
                <button className="btn btn-small" disabled={busy} onClick={() => analyse(venue)}>
                  {busy ? 'Opening' : venue.type === 'golf' ? 'Analyse course' : 'Analyse'}
                </button>
                {venue.lead_id && <Link className="btn btn-ghost btn-small" to={`/admin/club/${venue.lead_id}`}>Contacts</Link>}
                <a className="btn btn-ghost btn-small" href={`https://www.openstreetmap.org/${venue.osm_id}`} target="_blank" rel="noreferrer" title="Fix or add details on OpenStreetMap">
                  Map source
                </a>
              </div>
              <p className="muted small venue-credit">{venue.credit}. Details are what local mappers have added, so check them before a meeting.</p>
            </div>
          ) : (
            <p className="muted small venue-card">Pick a venue in the list or on the map to see its grounds and pitches.</p>
          )}
        </div>
      </div>
    </div>
  );
}
