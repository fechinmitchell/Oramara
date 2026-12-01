// oramara/frontend/src/fieldfalcon/FFMapHero.jsx
// The live map on the FieldFalcon home page. It opens on the Clifden GAA pitch with twelve months of
// satellite vigour, the rain that fell and care tips for each month. Everything is saved in the site,
// so nobody looking at it uses any API. Visitors can search for their own ground to start their free map.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { CLIFDEN_MAP } from '../config/clifdenMonths.js';
import { healthScore, meterPosition, rainWord, tipsFor, vigourWord } from '../config/turfTips.js';

const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Turf health: Copernicus Sentinel 2 · Rain: NASA POWER';
export const PITCH_QUERY_KEY = 'ff_pitch_query';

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
  const mapEl = useRef(null);
  const map = useRef(null);
  const overlay = useRef(null);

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
    };
  }, []);

  // The month's vigour layer over the pitch
  useEffect(() => {
    if (!map.current) return;
    if (overlay.current) {
      overlay.current.remove();
      overlay.current = null;
    }
    if (m.image && showLayer) overlay.current = L.imageOverlay(m.image, data.bounds, { opacity: 0.85, interactive: false }).addTo(map.current);
  }, [idx, showLayer]);

  const zoom = (d) => map.current?.setZoom(map.current.getZoom() + d);
  const fit = () => map.current?.fitBounds(L.latLngBounds(data.pitch).pad(0.35), { maxZoom: 18 });
  // The meter: strong counts in full, a step behind counts half
  const score = healthScore(m);

  function analyse(e) {
    e.preventDefault();
    try {
      if (query.trim()) localStorage.setItem(PITCH_QUERY_KEY, query.trim().slice(0, 120));
    } catch {}
    nav('/signup');
  }

  return (
    <div className="ffm">
      <div className="ffm-stage">
        <div className="ffm-map" ref={mapEl} />
        <span className="ffm-tag">Live example: {data.club}</span>
        <MapTools onZoom={zoom} onFit={fit} layer={showLayer} onLayer={() => setShowLayer((x) => !x)} disabled={!m.image} />
        {score !== null && <Meter score={score} word={v.word} tone={v.tone} />}
        {!m.image && <span className="ffm-cloud">Too cloudy in {monthName(m.month, true)} for a clear view</span>}
        {m.image && showLayer && (
          <div className="ffm-legend" aria-label="Map key">
            <span><i className="k-green" />As good as its best turf</span>
            <span><i className="k-gold" />A step behind</span>
            <span><i className="k-red" />Clearly behind</span>
            <span><i className="k-brown" />Brown or bare</span>
          </div>
        )}
      </div>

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
              {m.strongPct}% strong · {m.moderatePct}% a step behind · {m.thinPct}% clearly behind · average {m.tempC}°C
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

      <div className="ffm-months" role="tablist" aria-label="Months">
        {months.map((x, i) => {
          const t = vigourWord(x).tone;
          return (
            <button
              key={x.month}
              type="button"
              role="tab"
              aria-selected={i === idx}
              className={`ffm-month ${i === idx ? 'on' : ''}`}
              onClick={() => setIdx(i)}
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
        onChange={(e) => setIdx(Number(e.target.value))}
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
        Each 10 m square of the pitch is compared with the pitch's own best turf that month, using only clear views from
        Copernicus Sentinel 2. Squares touching the edge are left out so car parks and paths cannot creep in. Patches smaller
        than a square show up in the aerial photo health map in your report. Rain is a NASA POWER estimate for the area.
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
