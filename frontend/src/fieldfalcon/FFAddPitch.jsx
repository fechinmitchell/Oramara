// oramara/frontend/src/fieldfalcon/FFAddPitch.jsx
// FieldFalcon "Add your pitch": search for the ground by name, address or Eircode, tap the four corners of the
// pitch on the satellite map, then watch the free health map being made. An outline drawn on the home page before
// signing up is already there. Opens the map in the account when it is ready.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import FFLogo from './FFLogo.jsx';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { FF } from '../config/fieldfalcon.js';
import { PITCH_QUERY_KEY, searchPlaces } from './FFMapHero.jsx';
import { attachDrawer, clearDraft, loadDraft, outlineArea, outlineProblem } from './drawPitch.js';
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
  const [corners, setCorners] = useState([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [analysisId, setAnalysisId] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const mapEl = useRef(null);
  const map = useRef(null);
  const drawer = useRef(null);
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
    drawer.current = attachDrawer(m, setCorners);
    map.current = m;
    // An outline drawn on the home page before signing up
    const draft = loadDraft();
    if (draft) {
      drawer.current.set(draft.corners);
      m.fitBounds(L.latLngBounds(draft.corners).pad(0.3), { maxZoom: 19 });
    }
    return () => {
      drawer.current?.remove();
      drawer.current = null;
      m.remove();
      map.current = null;
    };
  }, [stage]);

  // Start with a search for the club name they signed up with, unless the pitch is already drawn
  useEffect(() => {
    if (stage === 'pick' && me?.club?.name && !results.length && !loadDraft()) runSearch(savedQuery() || me.club.name);
  }, [stage, me]);

  async function runSearch(q) {
    if (!q || q.trim().length < 3) return;
    setSearching(true);
    setError('');
    setNote('');
    try {
      const { list, eircodeTown } = await searchPlaces(q.trim());
      setResults(list);
      if (!list.length) setError('Nothing found. Try the town name, then move the map to your pitch.');
      else {
        goTo(list[0]);
        if (eircodeTown) setNote(`That Eircode is in ${eircodeTown}. Find your pitch from there.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  }

  function goTo(place) {
    if (!map.current) return;
    map.current.setView([place.lat, place.lon], place.town ? 15 : 18);
  }

  async function submit() {
    if (outlineProblem(corners)) return;
    setStage('sending');
    setError('');
    try {
      const lat = corners.reduce((s, p) => s + p[0], 0) / 4;
      const lon = corners.reduce((s, p) => s + p[1], 0) / 4;
      const { request } = await portalApi('/pitch', { method: 'POST', body: { lat, lon, corners } });
      clearDraft();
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
  const problem = outlineProblem(corners);
  const area = corners.length === 4 ? Math.round(outlineArea(corners) / 100) * 100 : 0;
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
              Search for your club, course, town or Eircode, zoom in, then tap the four corners of your main pitch on the
              satellite map. Drag any corner that is not quite right.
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
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Club, town, address or Eircode" aria-label="Search for your ground" />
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
                {note && <p className="ff-muted" role="status">{note}</p>}
                {error && <p className="ff-auth-error" role="alert">{error}</p>}
                <div className="ff-add-ready">
                  <p className="ff-muted">
                    {corners.length < 4
                      ? `Tap the corners of the playing surface: ${corners.length} of 4 done.`
                      : problem || `About ${area.toLocaleString('en-IE')} m² marked. Drag any corner to fix it.`}
                  </p>
                  <div className="ff-add-undo">
                    <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.undo()} disabled={!corners.length}>Undo</button>
                    <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.clear()} disabled={!corners.length}>Start again</button>
                  </div>
                  <button type="button" className="ff-btn ff-btn-turf ff-btn-big" disabled={Boolean(problem) || stage === 'sending'} onClick={submit}>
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
