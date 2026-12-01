// oramara/frontend/src/fieldfalcon/FFAddPitch.jsx
// FieldFalcon "Add your pitch": search for the ground, drop a pin on the pitch on the satellite map,
// then watch the free health map being made. Opens the map in the account when it is ready.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import FFLogo from './FFLogo.jsx';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { FF } from '../config/fieldfalcon.js';
import { PITCH_QUERY_KEY } from './FFMapHero.jsx';
import './ff.css';

const IRELAND = [53.4, -8.0];
const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Search © OpenStreetMap contributors';
const POLL_MS = 5000;
const STEPS = [
  [0, 'Finding your pitch on the map'],
  [15000, 'Fetching the satellite photo'],
  [30000, 'Mapping the health of the turf'],
  [50000, 'Writing your care plan'],
  [80000, 'Putting your map together']
];

// Look up a place with OpenStreetMap's free search, Ireland and the UK only
async function searchPlaces(q) {
  const params = new URLSearchParams({ q, format: 'json', countrycodes: 'ie,gb', limit: '6' });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error('Search is busy, please try again in a moment');
  return (await res.json()).map((p) => ({
    id: p.place_id,
    name: p.display_name.split(',').slice(0, 3).join(','),
    lat: Number(p.lat),
    lon: Number(p.lon)
  }));
}

// What they typed in the home page map, if anything: searched first, then forgotten
function savedQuery() {
  try {
    return localStorage.getItem(PITCH_QUERY_KEY) || '';
  } catch {
    return '';
  }
}

export default function FFAddPitch() {
  const nav = useNavigate();
  const [me, setMe] = useState(null);
  const [stage, setStage] = useState('loading'); // loading, pick, sending, working, ready, queued, review
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [pin, setPin] = useState(null);
  const [error, setError] = useState('');
  const [analysisId, setAnalysisId] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const mapEl = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const started = useRef(Date.now());

  // Who is here, and whether a free map is already on its way
  useEffect(() => {
    if (!portalAuth.token) return;
    wakeServer();
    Promise.all([portalApi('/me'), portalApi('/pitch')])
      .then(([m, p]) => {
        setMe(m);
        setQuery(savedQuery() || m.club?.name || '');
        showRequest(p.request, true);
      })
      .catch((err) => {
        setError(err.message);
        setStage('pick');
      });
  }, []);

  function showRequest(r, first = false) {
    if (!r) return setStage('pick');
    if (r.status === 'ready') {
      setAnalysisId(r.analysisId);
      setStage('ready');
    } else if (r.status === 'queued' || r.paused) setStage('queued');
    else if (r.status === 'needs_review' || r.status === 'failed') setStage('review');
    else {
      if (first) started.current = Date.now();
      setStage('working');
    }
  }

  // The satellite map, made once the pick step shows
  useEffect(() => {
    if (stage !== 'pick' || map.current || !mapEl.current) return;
    const m = L.map(mapEl.current, { zoomControl: true, maxZoom: 20, rotate: false, rotateControl: false }).setView(IRELAND, 6);
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    m.on('click', (e) => placePin(e.latlng.lat, e.latlng.lng));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, [stage]);

  // Start with a search for the club name they signed up with
  useEffect(() => {
    if (stage === 'pick' && me?.club?.name && !results.length) runSearch(savedQuery() || me.club.name);
  }, [stage, me]);

  function placePin(lat, lon) {
    setPin({ lat, lon });
    const icon = L.divIcon({ className: 'ff-pin', html: '<span></span>', iconSize: [30, 30], iconAnchor: [15, 30] });
    if (marker.current) marker.current.setLatLng([lat, lon]);
    else marker.current = L.marker([lat, lon], { icon, draggable: true }).addTo(map.current);
    marker.current.off('dragend').on('dragend', (e) => {
      const p = e.target.getLatLng();
      setPin({ lat: p.lat, lon: p.lng });
    });
  }

  async function runSearch(q) {
    if (!q || q.trim().length < 3) return;
    setSearching(true);
    setError('');
    try {
      const list = await searchPlaces(q.trim());
      setResults(list);
      if (!list.length) setError('Nothing found. Try the town name, then move the map to your pitch.');
      else goTo(list[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  function goTo(place) {
    if (!map.current) return;
    map.current.setView([place.lat, place.lon], 17);
    placePin(place.lat, place.lon);
  }

  async function submit() {
    if (!pin) return;
    setStage('sending');
    setError('');
    try {
      const { request } = await portalApi('/pitch', { method: 'POST', body: pin });
      try {
        localStorage.removeItem(PITCH_QUERY_KEY);
      } catch {}
      started.current = Date.now();
      showRequest(request);
    } catch (err) {
      setError(err.message);
      setStage('pick');
    }
  }

  // Check back while the map is being made
  useEffect(() => {
    if (stage !== 'working') return undefined;
    const tick = setInterval(() => setElapsed(Date.now() - started.current), 1000);
    const poll = setInterval(() => {
      portalApi('/pitch').then((p) => showRequest(p.request)).catch(() => {});
    }, POLL_MS);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [stage]);

  if (!portalAuth.token) return <Navigate to="/login" replace />;
  const step = [...STEPS].reverse().find(([at]) => elapsed >= at)?.[1] || STEPS[0][1];

  return (
    <div className="ff ff-add">
      <header className="ff-add-top">
        <div className="container ff-add-top-inner">
          <FFLogo light={false} href="/portal" />
          <Link to="/portal" className="ff-add-skip">My account</Link>
        </div>
      </header>

      <main className="container ff-add-main">
        {(stage === 'pick' || stage === 'sending') && (
          <>
            <p className="ff-eyebrow">Step 1 of 2</p>
            <h1>Show us your pitch</h1>
            <p className="ff-muted ff-add-lead">
              Search for your club or course, then tap the middle of your main pitch on the satellite map. Drag the pin
              if it is not quite right.
            </p>
            <div className="ff-add-grid">
              <div className="ff-add-side">
                <form
                  className="ff-add-search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    runSearch(query);
                  }}
                >
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Club, course or town" aria-label="Search for your ground" />
                  <button className="ff-btn ff-btn-dark" disabled={searching}>{searching ? 'Looking...' : 'Search'}</button>
                </form>
                {results.length > 0 && (
                  <ul className="ff-add-results">
                    {results.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => goTo(r)}>{r.name}</button>
                      </li>
                    ))}
                  </ul>
                )}
                {error && <p className="ff-auth-error" role="alert">{error}</p>}
                <div className="ff-add-ready">
                  <p className="ff-muted">
                    {pin ? 'Pin placed. Make sure it sits on the grass of your main pitch.' : 'Tap your pitch on the map to place the pin.'}
                  </p>
                  <button type="button" className="ff-btn ff-btn-turf ff-btn-big" disabled={!pin || stage === 'sending'} onClick={submit}>
                    {stage === 'sending' ? 'Starting...' : 'Make my health map'}
                  </button>
                </div>
              </div>
              <div className="ff-add-map" ref={mapEl} />
            </div>
          </>
        )}

        {stage === 'loading' && (
          <div className="ff-add-state">
            <div className="ff-spinner" />
          </div>
        )}

        {stage === 'working' && (
          <div className="ff-add-state">
            <p className="ff-eyebrow">Step 2 of 2</p>
            <div className="ff-spinner" />
            <h1>Making your health map</h1>
            <p className="ff-add-step">{step}...</p>
            <p className="ff-muted">This usually takes about a minute. You can leave this page and it will be in your account when it is done.</p>
          </div>
        )}

        {stage === 'ready' && (
          <div className="ff-add-state">
            <span className="ff-add-tick">✓</span>
            <h1>Your health map is ready</h1>
            <p className="ff-muted">See your score, the weak spots and what to do about them.</p>
            <button type="button" className="ff-btn ff-btn-turf ff-btn-big" onClick={() => nav(analysisId ? `/portal/report/${analysisId}` : '/portal')}>
              Open my map
            </button>
          </div>
        )}

        {stage === 'queued' && (
          <div className="ff-add-state">
            <h1>You are in the queue</h1>
            <p className="ff-muted">
              Lots of clubs asked for maps today, so yours will be made first thing tomorrow. It will be waiting in your account.
            </p>
            <Link to="/portal" className="ff-btn ff-btn-dark ff-btn-big">Go to my account</Link>
          </div>
        )}

        {stage === 'review' && (
          <div className="ff-add-state">
            <h1>We are taking a closer look</h1>
            <p className="ff-muted">
              We could not outline your pitch on the map by ourselves, so our team will do it by hand. Your map will be in
              your account within a day. Questions? Email <a href={`mailto:${FF.email}`}>{FF.email}</a>
            </p>
            <Link to="/portal" className="ff-btn ff-btn-dark ff-btn-big">Go to my account</Link>
          </div>
        )}
      </main>
    </div>
  );
}
