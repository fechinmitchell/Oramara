// oramara/frontend/src/pages/admin/CourseReport.jsx
// Printable golf course report: course turf health, the holes that need most work, every hole's green, fairway
// and tees, and how much Oramara Seaweed Biostimulant the course needs. Print, then Save as PDF for an emailable copy.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import L from '../../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { api } from '../../api.js';
import { BRAND, TECH } from '../../config/brand.js';
import { RATES, RATE, drumsFor, drumsCost } from '../../config/products.js';
import { SPOTS, BUNKER_SPOTS, KIND_LABEL, KIND_STYLE, BAND, bandOf, scoreColour, badgeSpot, fmtM2, holesInWords } from '../../config/course.js';
import { SpotBar } from './CourseAnalysis.jsx';
import './analysis.css';
import './course.css';
import Loader from '../../components/Loader.jsx';

const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;

// Sprays in a season: greens and tees get light, regular sprays; fairways fewer, at the same rate
const SPRAYS = { green: 10, tee: 10, fairway: 6 };
const RECOVERY_SPRAYS = 4; // extra recovery rate sprays on the weakest greens
const MAINT = RATES[0].litresPerHectare;
const RECOVERY = RATES[1].litresPerHectare;

const drumsText = (drums) => drums.map((d) => `${d.count} × ${d.pack.name.replace(' drum', '')}`).join(' + ');
const round1 = (v) => Math.round(v * 10) / 10;

export default function CourseReport() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const holesParam = params.get('holes') || ''; // a report on part of the course, such as 1-9
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const mapEl = useRef(null);

  useEffect(() => {
    api(`/courses/${id}?previews=1${holesParam ? `&holes=${encodeURIComponent(holesParam)}` : ''}`).then(setData).catch((err) => setError(err.message));
  }, [id, holesParam]);

  // A still map of the whole course with the measured colours and the hole numbers
  useEffect(() => {
    if (!data || !mapEl.current) return;
    const { course: c, surfaces } = data;
    const m = L.map(mapEl.current, {
      zoomControl: false, attributionControl: true, rotateControl: false, dragging: false, scrollWheelZoom: false,
      doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false
    });
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, {
      maxZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics · © OpenStreetMap contributors'
    }).addTo(m);
    if (c.outline?.length) L.polygon(c.outline, { color: '#d9b25a', weight: 2, dashArray: '8 6', fill: false }).addTo(m);
    surfaces.forEach((s) => s.overlay && s.bounds && L.imageOverlay(s.overlay, s.bounds, { opacity: 0.9 }).addTo(m));
    (c.holes || []).forEach((h) => {
      [...h.fairways.map((p) => ['fairway', p]), ...h.tees.map((p) => ['tee', p]), ...(h.bunkers || []).map((p) => ['bunker', p]), ...(h.green ? [['green', h.green]] : [])].forEach(([k, p]) =>
        L.polygon(p, { ...KIND_STYLE[k], weight: 1.2, fillOpacity: 0 }).addTo(m)
      );
      const spot = badgeSpot(h);
      const hs = c.summary?.holes?.find((x) => x.n === h.n);
      if (spot) {
        L.marker(spot, {
          icon: L.divIcon({
            className: 'hole-badge-wrap',
            html: `<span class="hole-badge" style="background:${hs && Number.isFinite(hs.score) ? scoreColour(hs.score) : '#10181a'}">${h.n}</span>`,
            iconSize: [26, 26],
            iconAnchor: [13, 30]
          })
        }).addTo(m);
      }
    });
    // A report on some holes fits those holes; the whole course fits its outline
    const holePts = (c.holes || []).flatMap((h) => [...(h.green || []), ...h.fairways.flat(), ...h.tees.flat(), ...(h.bunkers || []).flat()]);
    const pts = c.picked || !c.outline?.length ? holePts : c.outline;
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [12, 12] });
    return () => m.remove();
  }, [data]);

  if (!data) return <div className="report-page">{error ? <p className="error">{error}</p> : <Loader label="Loading the course report" />}</div>;

  const { course: c, lead, surfaces } = data;
  const s = c.summary || {};
  const holes = (s.holes || []).filter((h) => Number.isFinite(h.score));
  const name = c.label || lead?.name || 'Golf course';
  const date = new Date(c.analysed_at || c.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' });
  const photo = s.photoDate ? new Date(s.photoDate).toLocaleDateString('en-IE', { month: 'long', year: 'numeric' }) : null;
  const byHole = (n, kind) => surfaces.filter((x) => x.hole === n && x.kind === kind && !x.error);
  const worst = (s.worstHoles || []).map((n) => s.holes.find((h) => h.n === n)).filter(Boolean);
  const partOf = c.picked ? holesInWords(c.picked) : '';

  // Season amounts of Oramara Seaweed Biostimulant for the measured areas
  const area = { green: s.greens?.areaM2 || 0, tee: s.tees?.areaM2 || 0, fairway: s.fairways?.areaM2 || 0 };
  const weakGreens = (s.worstGreens || []).reduce((t, n) => t + byHole(n, 'green').reduce((a, x) => a + (x.area_m2 || 0), 0), 0);
  const planRows = [
    { label: 'Greens', m2: area.green, sprays: SPRAYS.green, rate: MAINT },
    { label: 'Tees', m2: area.tee, sprays: SPRAYS.tee, rate: MAINT },
    { label: 'Recovery on the weakest greens', m2: weakGreens, sprays: RECOVERY_SPRAYS, rate: RECOVERY }
  ].filter((r) => r.m2 > 0);
  const litresOf = (r) => round1((r.m2 / 10000) * r.rate * r.sprays);
  const core = round1(planRows.reduce((t, r) => t + litresOf(r), 0));
  const fairwayLitres = round1((area.fairway / 10000) * MAINT * SPRAYS.fairway);
  const coreDrums = drumsFor(Math.max(1, Math.ceil(core)));
  const allDrums = drumsFor(Math.max(1, Math.ceil(core + fairwayLitres)));
  const coreCost = drumsCost(coreDrums);
  const allCost = drumsCost(allDrums);
  const perSpray = (m2) => `${round1((m2 / 10000) * MAINT)} L in ${Math.round((m2 / 10000) * RATE.waterLitresPerHectare)} L of water`;

  return (
    <div className="report-page course-report">
      <div className="report-toolbar no-print">
        <Link to={lead ? `/admin/course/${lead.id}?course=${c.id}` : '/admin/analysis'} className="btn btn-ghost btn-small">Back to the course</Link>
        <button className="btn btn-small" onClick={() => window.print()}>Print or save as PDF</button>
      </div>

      <header className="cr-head">
        <div>
          <div className="cr-brand">{TECH.name}<small>{TECH.byline} · Course turf report</small></div>
          <h1>{name}</h1>
          <span className="muted">{[partOf, lead?.county ? `Co. ${lead.county}` : ''].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="cr-meta">
          <div>{date}</div>
          <div>{holes.length} holes measured</div>
          {photo && <div>Aerial photo from {photo}</div>}
        </div>
      </header>

      <div className="cr-tiles">
        <div className="cr-tile main">
          <span className="small muted">{partOf ? `${partOf}, turf health` : 'Course turf health'}</span>
          <span className="cr-tile-score" style={{ color: scoreColour(s.score) }}>{s.score ?? '·'}</span>
          <strong style={{ color: BAND[bandOf(s.score)].colour }}>{BAND[bandOf(s.score)].label}</strong>
        </div>
        {[['Greens', s.greens], ['Fairways', s.fairways], ['Tees', s.tees], ['Bunkers', s.bunkers]].map(([label, part]) => (
          <div key={label} className="cr-tile">
            <span className="small muted">{label}{part ? ` · ${label === 'Bunkers' ? `${part.count}` : fmtM2(part.areaM2)}` : ''}</span>
            <span className="cr-tile-score" style={{ color: part ? scoreColour(part.score) : undefined }}>{part ? part.score : '·'}</span>
            {part && <SpotBar values={part} spots={label === 'Bunkers' ? BUNKER_SPOTS : SPOTS} />}
          </div>
        ))}
      </div>

      <p className="small">
        Turf health is out of 100. Every green, fairway and tee is measured on its own from the aerial photo, and each spot is
        judged against that surface's own best turf: <strong>Healthy</strong>, <strong>Stressed</strong> (paler or yellowing),{' '}
        <strong>Distressed</strong> (clearly yellow or thin) or <strong>Worn</strong> (brown, dead or bare looking). A hole's score
        weights the green at half, the fairway at 30% and the tees at 20%. Bunkers are scored apart, as the share of each bunker that
        is <strong>clean sand</strong>, against <strong>grass or weeds</strong> creeping in and sand that looks <strong>wet or dark</strong>.
      </p>

      <section className="cr-section">
        <h2>The course from above</h2>
        <div ref={mapEl} className="cr-map" />
        <div className="spot-legend small" style={{ marginTop: '0.4rem' }}>
          {[...SPOTS, ...BUNKER_SPOTS.filter((x) => x.label !== 'Grass or weeds')].map((x) => <span key={x.label}><i style={{ background: x.colour }} />{x.label}</span>)}
          <span className="muted">Numbers are hole numbers, coloured by hole score.</span>
        </div>
      </section>

      {worst.length > 0 && (
        <section className="cr-section">
          <h2>Holes that need most work</h2>
          <div className="cr-worst">
            {worst.map((h) => {
              const weakest = ['green', 'fairway', 'tee'].filter((k) => h[k]).sort((a, b) => h[a].score - h[b].score)[0];
              return (
                <div key={h.n} className="cr-worst-card" style={{ borderLeftColor: scoreColour(h.score) }}>
                  <h3>Hole {h.n} · {h.score}</h3>
                  <div className="muted small">Par {h.par}{weakest ? ` · weakest: ${KIND_LABEL[weakest].toLowerCase()} ${h[weakest].score}` : ''}</div>
                  {weakest && <p className="cr-advice">{h.advice[weakest][0]}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="cr-section">
        <h2>Hole by hole</h2>
        <table className="cr-table">
          <thead>
            <tr><th>Hole</th><th>Par</th><th>Length</th><th>Green</th><th>Fairway</th><th>Tees</th><th>Score</th><th>Distressed or worn</th><th>Bunkers</th></tr>
          </thead>
          <tbody>
            {(s.holes || []).map((h) => {
              const weak = ['green', 'fairway', 'tee'].map((k) => h[k]).filter(Boolean);
              const weakM2 = weak.reduce((t, p) => t + ((p.distressedPct + p.wornPct) / 100) * p.areaM2, 0);
              const allM2 = weak.reduce((t, p) => t + p.areaM2, 0);
              return (
                <tr key={h.n}>
                  <td><strong>{h.n}</strong></td>
                  <td>{h.par}</td>
                  <td>{h.lengthM ? `${h.lengthM} m` : ''}</td>
                  {['green', 'fairway', 'tee'].map((k) => (
                    <td key={k}>{h[k] ? <span className="cr-pill" style={{ background: scoreColour(h[k].score) }}>{h[k].score}</span> : <span className="muted">·</span>}</td>
                  ))}
                  <td className="cr-score" style={{ color: scoreColour(h.score) }}>{Number.isFinite(h.score) ? h.score : '·'}</td>
                  <td>{allM2 ? `${Math.round((weakM2 / allM2) * 100)}%` : ''}</td>
                  <td>{h.bunker ? <span className="cr-pill" style={{ background: scoreColour(h.bunker.score) }}>{h.bunker.score}</span> : <span className="muted">·</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="cr-section cr-break">
        <h2>Each hole</h2>
        <div className="cr-holes">
          {holes.map((h) => {
            const green = byHole(h.n, 'green')[0];
            const fairway = byHole(h.n, 'fairway')[0];
            const tee = byHole(h.n, 'tee')[0];
            const photos = [green && ['Green', green], fairway ? ['Fairway', fairway] : tee && ['Tee', tee]].filter(Boolean);
            const tips = ['green', 'fairway', 'tee', 'bunker'].filter((k) => h[k] && h.advice?.[k]?.length).map((k) => h.advice[k][0]);
            return (
              <article key={h.n} className="cr-hole">
                <div className="cr-hole-head">
                  <span className="hole-num" style={{ background: scoreColour(h.score) }}>{h.n}</span>
                  <strong>Hole {h.n}</strong>
                  <span className="muted small">Par {h.par}{h.lengthM ? ` · ${h.lengthM} m` : ''}</span>
                  <span className="spacer" />
                  <strong style={{ color: scoreColour(h.score) }}>{h.score}</strong>
                </div>
                {photos.length > 0 && (
                  <div className="cr-photos">
                    {photos.map(([label, x]) => (
                      <figure key={label} className="cr-photo">
                        {x.preview && <img src={x.preview} alt={`Hole ${h.n} ${label.toLowerCase()} turf health map`} />}
                        <figcaption>{label} · {fmtM2(x.area_m2)}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                {['green', 'fairway', 'tee'].filter((k) => h[k]).map((k) => (
                  <div key={k} className="cr-surface">
                    <span>{KIND_LABEL[k]}</span>
                    <b style={{ color: scoreColour(h[k].score) }}>{h[k].score}</b>
                    <SpotBar values={h[k]} />
                  </div>
                ))}
                {h.bunker && (
                  <div className="cr-surface">
                    <span>{h.bunker.count === 1 ? 'Bunker' : `${h.bunker.count} bunkers`}</span>
                    <b style={{ color: scoreColour(h.bunker.score) }}>{h.bunker.score}</b>
                    <SpotBar values={h.bunker} spots={BUNKER_SPOTS} />
                  </div>
                )}
                {tips.length > 0 && <p className="cr-advice">{[...new Set(tips)].slice(0, 3).join(' ')}</p>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="cr-section cr-break">
        <h2>{BRAND.product} for this course</h2>
        <p className="small">
          Sized on the areas measured above, at the maintenance rate of {MAINT} L per hectare in {RATE.waterLitresPerHectare} L of water,
          every two to four weeks from March to October, with extra sprays at the recovery rate of {RECOVERY} L per hectare on the weakest greens.
        </p>
        <div className="cr-plan">
          <table>
            <thead><tr><th>Area</th><th>Size</th><th>One spray</th><th>Season</th></tr></thead>
            <tbody>
              {planRows.map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  <td>{fmtM2(r.m2)}</td>
                  <td>{round1((r.m2 / 10000) * r.rate)} L</td>
                  <td>{r.sprays} sprays · {litresOf(r)} L</td>
                </tr>
              ))}
              <tr><td><strong>Greens and tees</strong></td><td /><td /><td><strong>{core} L</strong></td></tr>
              {area.fairway > 0 && (
                <tr><td>Fairways (optional)</td><td>{fmtM2(area.fairway)}</td><td>{round1((area.fairway / 10000) * MAINT)} L</td><td>{SPRAYS.fairway} sprays · {fairwayLitres} L</td></tr>
              )}
            </tbody>
          </table>
          <div className="small">
            <p><strong>Greens and tees:</strong> {drumsText(coreDrums)}{coreCost != null ? `, about €${coreCost.toLocaleString('en-IE')} for the season` : ''}.</p>
            {area.fairway > 0 && (
              <p><strong>With the fairways too:</strong> {drumsText(allDrums)}{allCost != null ? `, about €${allCost.toLocaleString('en-IE')}` : ''}.</p>
            )}
            <p>One spray of all the greens takes {perSpray(area.green)}.</p>
            <p className="cr-note">Placeholder rates until our own trials confirm them. Areas are the measured surfaces, so aprons, surrounds and rough are not included.</p>
          </div>
        </div>
      </section>

      <section className="cr-section">
        <h2>How this was measured</h2>
        <p className="cr-note">
          Each surface was taken from {data.source}{photo ? `, photo from ${photo}` : ''}, at the closest zoom with a clear photo (about
          20 to 40 cm a pixel). Bunker outlines are slid up to 5 m onto the sand in the photo, as maps and photos can sit a few metres apart. Every spot's shade of green is compared with the best turf on that same surface, so it works in any light and
          suits fine fescue links turf as well as parkland greens. Bunkers and water are left out of the turf, and so is a strip just inside each edge.
          The holes, tees, fairways and greens come from OpenStreetMap and were checked on the map. This is a spot check of the day the photo
          was taken, not a trend: a walk of the worst holes confirms what the photo shows. {BRAND.name} · {BRAND.domain}
        </p>
      </section>
    </div>
  );
}
