// oramara/frontend/src/fieldfalcon/FFMapHero.jsx
// The live map on the FieldFalcon home page. It opens on the Clifden GAA pitch with twelve months of
// satellite turf health, the rain that fell and care tips for each month, plus a spot check from the aerial
// photo that picks out the brown and pale patches the satellite is too coarse to see. Everything is saved in the site,
// so nobody looking at it uses any API. Visitors can search for their own ground to start their free map.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { CLIFDEN_MAP, CLIFDEN_SPOTS } from '../config/clifdenMonths.js';
import { healthScore, meterPosition, rainWord, tipsFor, vigourWord } from '../config/turfTips.js';

const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Turf health: Copernicus Sentinel 2 · Rain: NASA POWER';
// The archived aerial photo under each spot check, so the map shows the same day as the analysis
const WAYBACK_URL = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{release}/{z}/{y}/{x}';
export const PITCH_QUERY_KEY = 'ff_pitch_query';

const shortDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IE', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayName = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const monthName = (ym, long = false) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IE', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' });

export default function FFMapHero() {
  const nav = useNavigate();
  const data = CLIFDEN_MAP;
  const months = data.months;
  const lastClear = useMemo(() => [...months].reverse().findIndex((m) => m.ndvi !== null), [months]);
  const [idx, setIdx] = useState(months.length - 1 - Math.max(0, lastClear));
  const [query, setQuery] = useState('');
  const [showLayer, setShowLayer] = useState(true);
  const [view, setView] = useState('trend'); // trend: the satellite month by month; spot: the aerial photo spot check
  const spot = view === 'spot';
  const [photoIdx, setPhotoIdx] = useState(CLIFDEN_SPOTS.length - 1);
  const SPOT = CLIFDEN_SPOTS[photoIdx];
  const mapEl = useRef(null);
  const map = useRef(null);
  const overlay = useRef(null);
  const photoTiles = useRef(null);

  const m = months[idx];
  const prev = [...months.slice(0, idx)].reverse().find((x) => x.ndvi !== null);
  const v = vigourWord(m);
  const tips = tipsFor({
    month: m.month,
    rainMm: m.rainMm,
    tempC: m.tempC,
    ndvi: m.ndvi,
    prevNdvi: prev?.ndvi ?? null,
    thinPct: m.thinPct,
    brownPct: m.brownPct,
    moisture: m.moisture
  });

  // The map, once
  useEffect(() => {
    const mp = L.map(mapEl.current, {
      zoomControl: false, // our own bigger buttons sit in the corner instead
      maxZoom: 20,
      scrollWheelZoom: false, // the page should scroll past the map, not zoom it
      rotate: false,
      rotateControl: false
    }).setView(data.centre, 18);
    // Frame the pitch with some of the grounds around it, on any screen size
    mp.fitBounds(L.latLngBounds(data.pitch).pad(0.35), { maxZoom: 18 });
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(mp);
    L.polygon(data.pitch, { color: '#ffffff', weight: 2, fill: false, opacity: 0.9 }).addTo(mp);
    map.current = mp;
    return () => {
      mp.remove();
      map.current = null;
      overlay.current = null;
      photoTiles.current = null;
    };
  }, []);

  // The month's vigour layer over the pitch
  useEffect(() => {
    if (!map.current) return;
    if (overlay.current) {
      overlay.current.remove();
      overlay.current = null;
    }
    if (photoTiles.current) {
      photoTiles.current.remove();
      photoTiles.current = null;
    }
    if (spot) {
      photoTiles.current = L.tileLayer(WAYBACK_URL.replace('{release}', SPOT.wayback), { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(map.current);
    }
    if (!showLayer) return;
    if (spot) overlay.current = L.imageOverlay(SPOT.image, SPOT.bounds, { opacity: 0.8, interactive: false }).addTo(map.current);
    else if (m.image) overlay.current = L.imageOverlay(m.image, data.bounds, { opacity: 0.85, interactive: false }).addTo(map.current);
  }, [idx, showLayer, spot, photoIdx]);

  const zoom = (d) => map.current?.setZoom(map.current.getZoom() + d);
  const fit = () => map.current?.fitBounds(L.latLngBounds(data.pitch).pad(0.35), { maxZoom: 18 });
  // The meter: strong counts in full, a step behind counts half
  const score = healthScore(m);
  const pickMonth = (i) => {
    setIdx(i);
    setView('trend');
  };

  function analyse(e) {
    e.preventDefault();
    try {
      if (query.trim()) localStorage.setItem(PITCH_QUERY_KEY, query.trim().slice(0, 120));
    } catch {}
    nav('/signup');
  }

  return (
    <div className="ffm">
      <div className="ffm-views" role="tablist" aria-label="What the map shows">
        <button type="button" role="tab" aria-selected={!spot} className={!spot ? 'on' : ''} onClick={() => setView('trend')}>
          Monthly trend
          <small>Satellite, every 10 m</small>
        </button>
        <button type="button" role="tab" aria-selected={spot} className={spot ? 'on' : ''} onClick={() => setView('spot')}>
          Spot check
          <small>Aerial photos, every 18 cm</small>
        </button>
      </div>
      <div className="ffm-stage">
        <div className="ffm-map" ref={mapEl} />
        <span className="ffm-tag">{spot ? `Aerial photo taken ${dayName(SPOT.date)}` : `Live example: ${data.club}`}</span>
        <MapTools onZoom={zoom} onFit={fit} layer={showLayer} onLayer={() => setShowLayer((x) => !x)} disabled={!spot && !m.image} />
        {!spot && score !== null && <Meter score={score} word={v.word} tone={v.tone} />}
        {!spot && !m.image && <span className="ffm-cloud">Too cloudy in {monthName(m.month, true)} for a clear view</span>}
        {(spot || m.image) && showLayer && (
          <div className="ffm-legend" aria-label="Map key">
            <span><i className="k-green" />Healthy</span>
            <span><i className="k-gold" />Stressed</span>
            <span><i className="k-red" />Distressed</span>
            <span><i className={spot ? 'k-dirt' : 'k-brown'} />Worn</span>
          </div>
        )}
      </div>

      {spot ? (
        <aside className="ffm-panel">
          <p className="ffm-eyebrow">Spot check · {dayName(SPOT.date)}</p>
          <div className="ffm-photos" role="tablist" aria-label="Aerial photo">
            {CLIFDEN_SPOTS.map((p, i) => (
              <button key={p.date} type="button" role="tab" aria-selected={i === photoIdx} className={i === photoIdx ? 'on' : ''} onClick={() => setPhotoIdx(i)}>
                {shortDay(p.date)}
              </button>
            ))}
          </div>
          <div className="ffm-reading">
            <div>
              <span className="ffm-label">Patches to check</span>
              <strong className="ffm-big gold">
                {Math.round(SPOT.stressedPct + SPOT.distressedPct + SPOT.wornPct)}
                <small>% of the pitch</small>
              </strong>
              <span className="ffm-chip gold">{Math.round((SPOT.distressedPct + SPOT.wornPct) * 10) / 10}% distressed or worn</span>
            </div>
          </div>
          <div className="bar ffm-bar">
            <span style={{ width: `${SPOT.healthyPct}%` }} />
            <span style={{ width: `${SPOT.stressedPct}%` }} />
            <span style={{ width: `${SPOT.distressedPct + SPOT.wornPct}%` }} />
          </div>
          <p className="ffm-split">
            {SPOT.healthyPct}% healthy · {SPOT.stressedPct}% stressed · {SPOT.distressedPct}% distressed · {SPOT.wornPct}% worn
          </p>
          <dl className="ffm-key">
            <div><dt>Stressed</dt><dd>Paler or yellowing grass</dd></div>
            <div><dt>Distressed</dt><dd>Clearly yellow or thin</dd></div>
            <div><dt>Worn</dt><dd>Brown, dead or bare looking</dd></div>
          </dl>
          <h3>What it picked out</h3>
          <ul className="ffm-tips">
            {SPOT.spots.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="ffm-note">
            Free aerial photos are only taken every year or two, and mostly in spring, so these are the clear ones there are
            for Clifden. The monthly trend fills the gaps between them.
          </p>
        </aside>
      ) : (
        <aside className="ffm-panel">
          <p className="ffm-eyebrow">{monthName(m.month, true)}</p>
          <div className="ffm-reading">
            <div>
              <span className="ffm-label">Turf health</span>
              <strong className={`ffm-big ${v.tone}`}>
                {score !== null ? score : 'Cloud'}
                {score !== null && <small> /100</small>}
              </strong>
              <span className={`ffm-chip ${v.tone}`}>{v.word}</span>
            </div>
            <div>
              <span className="ffm-label">Rain</span>
              <strong className="ffm-big">
                {m.rainMm}
                <small> mm</small>
              </strong>
              <span className="ffm-chip">{rainWord(m.rainMm)}</span>
            </div>
          </div>
          {m.strongPct !== null && (
            <>
              <div className="bar ffm-bar">
                <span style={{ width: `${m.strongPct}%` }} />
                <span style={{ width: `${m.moderatePct}%` }} />
                <span style={{ width: `${m.thinPct}%` }} />
              </div>
              <p className="ffm-split">
                {m.strongPct}% healthy · {m.moderatePct}% stressed · {m.thinPct}% distressed or worn · average {m.tempC}°C
              </p>
            </>
          )}
          <h3>Tips for this month</h3>
          <ul className="ffm-tips">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </aside>
      )}

      <div className="ffm-months" role="tablist" aria-label="Months">
        {months.map((x, i) => {
          const t = vigourWord(x).tone;
          return (
            <button
              key={x.month}
              type="button"
              role="tab"
              aria-selected={i === idx}
              className={`ffm-month ${i === idx && !spot ? 'on' : ''}`}
              onClick={() => pickMonth(i)}
            >
              <strong>{monthName(x.month)}</strong>
              <i className={`ffm-dot ${t}`} aria-hidden="true" />
              <small>{x.rainMm} mm</small>
            </button>
          );
        })}
      </div>
      <input
        className="ffm-range"
        type="range"
        min="0"
        max={months.length - 1}
        value={idx}
        onChange={(e) => pickMonth(Number(e.target.value))}
        aria-label="Slide through the months"
      />

      <form className="ffm-own" onSubmit={analyse}>
        <div>
          <strong>Now see your own pitch</strong>
          <span>Free for one pitch or course. No card needed.</span>
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Your club, course or town" aria-label="Your club, course or town" />
        <button className="ff-btn ff-btn-turf">Analyse my pitch</button>
      </form>
      <p className="ffm-source">
        Healthy, stressed, distressed and worn are judged against the pitch's own best turf, so a pitch is never marked down
        just for the season or the light. Monthly trend: each 10 m square of the pitch is compared with the pitch's own best turf that month, using only clear
        views from Copernicus Sentinel 2, with squares touching the edge left out so car parks and paths cannot creep in. It
        shows which way the pitch is heading, not single spots. Spot check: each aerial photo judged every 18 cm by its shade
        of green against the pitch's own better turf, with line paint, shadow and patches under 2 m² left out. It shows the
        pitch on the day each photo was taken, so a patch it flags is worth walking over, not a diagnosis. Rain is a NASA
        POWER estimate for the area.
      </p>
    </div>
  );
}

// Zoom in and out, back to the pitch, and the analysis layer on or off
export function MapTools({ onZoom, onFit, layer, onLayer, disabled }) {
  return (
    <div className="ffm-tools">
      <div className="ffm-zoom">
        <button type="button" onClick={() => onZoom(1)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => onZoom(-1)} aria-label="Zoom out">−</button>
        {onFit && (
          <button type="button" onClick={onFit} aria-label="Back to the pitch" title="Back to the pitch">
            ⤢
          </button>
        )}
      </div>
      <button type="button" className={`ffm-switch ${layer ? 'on' : ''}`} onClick={onLayer} aria-pressed={layer} disabled={disabled}>
        <i aria-hidden="true" />
        Analysis {layer ? 'on' : 'off'}
      </button>
    </div>
  );
}

// How the pitch is doing that month, from poor to good, with a pointer
export function Meter({ score, word, tone }) {
  return (
    <div className="ffm-meter" aria-label={`Turf health ${score} out of 100, ${word}`}>
      <span className="ffm-meter-top">Good</span>
      <div className="ffm-meter-bar">
        <i style={{ bottom: `${meterPosition(score)}%` }} />
      </div>
      <span className="ffm-meter-bottom">Poor</span>
      <strong className={tone}>{score}</strong>
      <small>{word}</small>
    </div>
  );
}
