// oramara/frontend/src/fieldfalcon/FFMapHero.jsx
// The live map on the FieldFalcon home page. It opens on the Clifden GAA pitch with twelve months of
// satellite turf health, the rain that fell and care tips for each month, plus a spot check from the aerial
// photo that picks out the brown and pale patches the satellite is too coarse to see. Everything is saved in the site,
// so nobody looking at it uses any API. Visitors can also find their own ground by place name or Eircode, tap the
// four corners of their pitch and start their free map from it. The drawn outline is kept through sign up.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { CLIFDEN_MAP, CLIFDEN_SPOTS } from '../config/clifdenMonths.js';
import { healthScore, meterPosition, rainWord, tipsFor, vigourWord } from '../config/turfTips.js';
import { eircodeTown } from '../config/eircodeAreas.js';
import { portalAuth } from '../pages/portal/portalApi.js';
import { attachDrawer, loadDraft, outlineArea, outlineProblem, saveDraft } from './drawPitch.js';

const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Turf health: Copernicus Sentinel 2 · Rain: NASA POWER';
// The archived aerial photo under each spot check, so the map shows the same day as the analysis
const WAYBACK_URL =
  'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{release}/{z}/{y}/{x}';
export const PITCH_QUERY_KEY = 'ff_pitch_query';

const IRELAND = [53.4, -8.0];

// Look up a place with OpenStreetMap's free search, Ireland and the UK only. An Eircode goes to its post town.
export async function searchPlaces(text) {
  const town = eircodeTown(text);
  const params = new URLSearchParams({ q: town ? `${town}, Ireland` : text, format: 'json', countrycodes: 'ie,gb', limit: '6' });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error('Search is busy, please try again in a moment');
  const list = (await res.json()).map((p) => ({
    id: p.place_id,
    name: p.display_name.split(',').slice(0, 3).join(','),
    lat: Number(p.lat),
    lon: Number(p.lon),
    town: Boolean(town) || ['city', 'town', 'village', 'hamlet', 'administrative', 'suburb'].includes(p.type),
  }));
  return { list, eircodeTown: town };
}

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
  // trend: the satellite month by month; spot: the aerial photo spot check; mine: find and draw your own pitch
  const [view, setView] = useState('trend');
  const spot = view === 'spot';
  const mine = view === 'mine';
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState('');
  const [corners, setCorners] = useState([]);
  const [photoIdx, setPhotoIdx] = useState(CLIFDEN_SPOTS.length - 1);
  const SPOT = CLIFDEN_SPOTS[photoIdx];
  const mapEl = useRef(null);
  const map = useRef(null);
  const overlay = useRef(null);
  const photoTiles = useRef(null);
  const clifdenOutline = useRef(null);
  const drawer = useRef(null);
  const stageEl = useRef(null);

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
    moisture: m.moisture,
  });

  // The map, once
  useEffect(() => {
    const mp = L.map(mapEl.current, {
      zoomControl: false, // our own bigger buttons sit in the corner instead
      maxZoom: 20,
      scrollWheelZoom: false, // the page should scroll past the map, not zoom it
      rotate: false,
      rotateControl: false,
    }).setView(data.centre, 18);
    // Frame the pitch with some of the grounds around it, on any screen size
    mp.fitBounds(L.latLngBounds(data.pitch).pad(0.35), { maxZoom: 18 });
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(mp);
    clifdenOutline.current = L.polygon(data.pitch, { color: '#ffffff', weight: 2, fill: false, opacity: 0.9 }).addTo(mp);
    map.current = mp;
    return () => {
      drawer.current?.remove();
      drawer.current = null;
      mp.remove();
      map.current = null;
      overlay.current = null;
      photoTiles.current = null;
    };
  }, []);

  // Your own pitch: Clifden steps aside and the corner tool comes on, with any outline drawn here before
  useEffect(() => {
    const mp = map.current;
    if (!mp) return;
    if (mine) {
      clifdenOutline.current?.remove();
      if (!drawer.current) drawer.current = attachDrawer(mp, setCorners);
      const draft = loadDraft();
      if (draft && !corners.length) {
        drawer.current.set(draft.corners);
        mp.fitBounds(L.latLngBounds(draft.corners).pad(0.3), { maxZoom: 19 });
      } else if (!corners.length && !results.length) mp.setView(IRELAND, 7);
    } else {
      drawer.current?.remove();
      drawer.current = null;
      setCorners([]);
      if (clifdenOutline.current && !mp.hasLayer(clifdenOutline.current)) clifdenOutline.current.addTo(mp);
      if (!mp.getBounds().contains(L.latLngBounds(data.pitch))) fit();
    }
  }, [mine]);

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
      photoTiles.current = L.tileLayer(WAYBACK_URL.replace('{release}', SPOT.wayback), {
        maxZoom: 20,
        maxNativeZoom: 19,
        attribution: ATTRIBUTION,
      }).addTo(map.current);
    }
    if (!showLayer || mine) return;
    if (spot) overlay.current = L.imageOverlay(SPOT.image, SPOT.bounds, { opacity: 0.8, interactive: false }).addTo(map.current);
    else if (m.image) overlay.current = L.imageOverlay(m.image, data.bounds, { opacity: 0.85, interactive: false }).addTo(map.current);
  }, [idx, showLayer, spot, mine, photoIdx]);

  const zoom = (d) => map.current?.setZoom(map.current.getZoom() + d);
  const fit = () => map.current?.fitBounds(L.latLngBounds(data.pitch).pad(0.35), { maxZoom: 18 });
  const [locating, setLocating] = useState(false);
  const here = useRef(null);

  // Back to the Clifden example from wherever the map has been moved
  function backToClifden() {
    here.current?.remove();
    here.current = null;
    if (mine) setView('trend');
    fit();
  }

  // Where the visitor is now, from the browser (it asks them first). Their own pitch is then one search away.
  function locate() {
    setView('mine');
    if (!navigator.geolocation) {
      setSearchNote('This browser cannot share your location. Search for your club, town or Eircode instead.');
      return;
    }
    setLocating(true);
    setSearchNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const ll = [pos.coords.latitude, pos.coords.longitude];
        const mp = map.current;
        if (!mp) return;
        here.current?.remove();
        here.current = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f80ed', fillOpacity: 1, interactive: false }).addTo(mp);
        mp.setView(ll, 17);
        setSearchNote('This is where you are now. Move the map to your pitch, then tap its four corners.');
      },
      (err) => {
        setLocating(false);
        setSearchNote(
          err.code === 1
            ? 'No problem. Location is off for this site, so search for your club, town or Eircode instead.'
            : 'We could not find your location just now. Search for your club, town or Eircode instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }
  // The meter: strong counts in full, a step behind counts half
  const score = healthScore(m);
  const pickMonth = (i) => {
    setIdx(i);
    setView('trend');
  };

  async function runSearch(text) {
    const q = String(text || '').trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchNote('');
    try {
      const { list, eircodeTown: town } = await searchPlaces(q);
      setResults(list);
      if (!list.length) setSearchNote('Nothing found. Try your town, then move the map to your pitch.');
      else {
        goTo(list[0]);
        if (town) setSearchNote(`That Eircode is in ${town}. Find your pitch from there.`);
      }
    } catch (err) {
      setSearchNote(err.message);
    } finally {
      setSearching(false);
    }
  }

  function goTo(place) {
    map.current?.setView([place.lat, place.lon], place.town ? 15 : 18);
  }

  // From the box under the map: switch to your own pitch and look the place up
  function findMine(e) {
    e.preventDefault();
    setView('mine');
    runSearch(query);
    stageEl.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Keep the outline, then sign up (or go straight on for someone already signed in)
  function analyseMine() {
    if (outlineProblem(corners)) return;
    saveDraft(corners, query);
    try {
      if (query.trim()) localStorage.setItem(PITCH_QUERY_KEY, query.trim().slice(0, 120));
    } catch {}
    nav('/app'); // the app keeps the outline and asks for an account only when they press Analyse
  }

  const problem = outlineProblem(corners);
  const area = corners.length === 4 ? Math.round(outlineArea(corners) / 100) * 100 : 0;

  return (
    <div className="ffm">
      <div className="ffm-views" role="tablist" aria-label="What the map shows">
        <button type="button" role="tab" aria-selected={view === 'trend'} className={view === 'trend' ? 'on' : ''} onClick={() => setView('trend')}>
          Monthly trend
          <small>Satellite, every 10 m</small>
        </button>
        <button type="button" role="tab" aria-selected={spot} className={spot ? 'on' : ''} onClick={() => setView('spot')}>
          Spot check
          <small>Aerial photos, every 18 cm</small>
        </button>
        <button type="button" role="tab" aria-selected={mine} className={`ffm-views-mine ${mine ? 'on' : ''}`} onClick={() => setView('mine')}>
          Your pitch
          <small>Find it and draw it</small>
        </button>
      </div>
      <div className={`ffm-stage ${mine ? 'drawing' : ''}`} ref={stageEl}>
        <div className="ffm-map" ref={mapEl} />
        {mine ? (
          <>
            <MapTools onZoom={zoom} onLocate={locate} locating={locating} />
            <button type="button" className="ffm-tag ffm-tag-link" onClick={backToClifden} title="Back to the Clifden example">
              ← Live example: {data.club}
            </button>
            <span className="ffm-cloud ffm-hint">
              {corners.length < 4 ? `Tap corner ${corners.length + 1} of 4 of your pitch` : problem || 'Drag a corner to fix it'}
            </span>
          </>
        ) : (
          <>
            <button type="button" className="ffm-tag ffm-tag-link" onClick={backToClifden} title="Go to the Clifden pitch">
              {spot ? `Aerial photo taken ${dayName(SPOT.date)}` : `Live example: ${data.club}`}
            </button>
            <MapTools
              onZoom={zoom}
              onFit={fit}
              onLocate={locate}
              locating={locating}
              layer={showLayer}
              onLayer={() => setShowLayer((x) => !x)}
              disabled={!spot && !m.image}
            />
          </>
        )}
        {view === 'trend' && score !== null && <Meter score={score} word={v.word} tone={v.tone} />}
        {view === 'trend' && !m.image && <span className="ffm-cloud">Too cloudy in {monthName(m.month, true)} for a clear view</span>}
        {!mine && (spot || m.image) && showLayer && (
          <div className="ffm-legend" aria-label="Map key">
            <span>
              <i className="k-green" />
              Healthy
            </span>
            <span>
              <i className="k-gold" />
              Stressed
            </span>
            <span>
              <i className="k-red" />
              Distressed
            </span>
            <span>
              <i className={spot ? 'k-dirt' : 'k-brown'} />
              Worn
            </span>
          </div>
        )}
      </div>

      {mine ? (
        <aside className="ffm-panel">
          <p className="ffm-eyebrow">Your pitch</p>
          <h3 className="ffm-mine-title">Find your ground and tap the four corners of the pitch</h3>
          <form
            className="ffm-search"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query);
            }}
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Club, town, address or Eircode"
              aria-label="Club, town, address or Eircode"
            />
            <button className="ff-btn ff-btn-dark" disabled={searching}>
              {searching ? 'Looking...' : 'Find'}
            </button>
          </form>
          {searchNote && (
            <p className="ffm-note" role="status">
              {searchNote}
            </p>
          )}
          {results.length > 1 && (
            <ul className="ffm-results">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => goTo(r)}>
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ol className="ffm-steps">
            <li className={results.length || corners.length ? 'done' : ''}>Find your ground and zoom in until you can see the lines</li>
            <li className={corners.length === 4 ? 'done' : ''}>Tap the four corners of the playing surface ({corners.length} of 4)</li>
            <li>Get this month's turf health for it, free</li>
          </ol>
          {corners.length === 4 && !problem && (
            <p className="ffm-split">About {area.toLocaleString('en-IE')} m² marked. Drag any corner to fix it.</p>
          )}
          {corners.length === 4 && problem && <p className="ffm-note ffm-warn">{problem}</p>}
          <div className="ffm-mine-actions">
            <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.undo()} disabled={!corners.length}>
              Undo
            </button>
            <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.clear()} disabled={!corners.length}>
              Start again
            </button>
          </div>
          <button type="button" className="ff-btn ff-btn-turf ffm-go" disabled={Boolean(problem)} onClick={analyseMine}>
            Analyse my pitch
          </button>
          <p className="ffm-note">
            Free: this month's turf health for one pitch or course, with an email sign up and no card. Earlier months open with Pro.
          </p>
        </aside>
      ) : spot ? (
        <aside className="ffm-panel">
          <p className="ffm-eyebrow">Spot check · {dayName(SPOT.date)}</p>
          <div className="ffm-photos" role="tablist" aria-label="Aerial photo">
            {CLIFDEN_SPOTS.map((p, i) => (
              <button
                key={p.date}
                type="button"
                role="tab"
                aria-selected={i === photoIdx}
                className={i === photoIdx ? 'on' : ''}
                onClick={() => setPhotoIdx(i)}
              >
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
            <div>
              <dt>Stressed</dt>
              <dd>Paler or yellowing grass</dd>
            </div>
            <div>
              <dt>Distressed</dt>
              <dd>Clearly yellow or thin</dd>
            </div>
            <div>
              <dt>Worn</dt>
              <dd>Brown, dead or bare looking</dd>
            </div>
          </dl>
          <h3>What it picked out</h3>
          <ul className="ffm-tips">
            {SPOT.spots.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="ffm-note">
            Free aerial photos are only taken every year or two, and mostly in spring, so these are the clear ones there are for Clifden. The monthly
            trend fills the gaps between them.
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

      {!mine && (
        <>
          <div className="ffm-months" role="tablist" aria-label="Months">
            {months.map((x, i) => {
              const t = vigourWord(x).tone;
              return (
                <button
                  key={x.month}
                  type="button"
                  role="tab"
                  aria-selected={i === idx}
                  className={`ffm-month ${i === idx && view === 'trend' ? 'on' : ''}`}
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
        </>
      )}

      {!mine && (
        <form className="ffm-own" onSubmit={findMine}>
          <div>
            <strong>Now see your own pitch</strong>
            <span>Free for one pitch or course. No card needed.</span>
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Club, town, address or Eircode"
            aria-label="Club, town, address or Eircode"
          />
          <button className="ff-btn ff-btn-turf">Find my pitch</button>
        </form>
      )}
      <p className="ffm-source">
        Healthy, stressed, distressed and worn are judged against the pitch's own best turf, so a pitch is never marked down just for the season or
        the light. Monthly trend: each 10 m square of the pitch is compared with the pitch's own best turf that month, using only clear views from
        Copernicus Sentinel 2, with squares touching the edge left out so car parks and paths cannot creep in. It shows which way the pitch is
        heading, not single spots. Spot check: each aerial photo judged every 18 cm by its shade of green against the pitch's own better turf, with
        line paint, shadow and patches under 2 m² left out. It shows the pitch on the day each photo was taken, so a patch it flags is worth walking
        over, not a diagnosis. Rain is a NASA POWER estimate for the area.
      </p>
    </div>
  );
}

// Zoom in and out, back to the pitch, and the analysis layer on or off
export function MapTools({ onZoom, onFit, onLocate, locating, layer, onLayer, disabled }) {
  return (
    <div className="ffm-tools">
      <div className="ffm-zoom">
        <button type="button" onClick={() => onZoom(1)} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => onZoom(-1)} aria-label="Zoom out">
          −
        </button>
        {onFit && (
          <button type="button" onClick={onFit} aria-label="Back to the pitch" title="Back to the pitch">
            ⤢
          </button>
        )}
        {onLocate && (
          <button type="button" onClick={onLocate} aria-label="Go to my location" title="Go to my location" className={locating ? 'busy' : ''}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="4" fill="currentColor" />
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        )}
      </div>
      {onLayer && (
        <button type="button" className={`ffm-switch ${layer ? 'on' : ''}`} onClick={onLayer} aria-pressed={layer} disabled={disabled}>
          <i aria-hidden="true" />
          Analysis {layer ? 'on' : 'off'}
        </button>
      )}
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
