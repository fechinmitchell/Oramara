// oramara/frontend/src/fieldfalcon/FFApp.jsx
// The FieldFalcon app: one full width map where people find their ground, draw their pitch and get its turf health,
// without ever leaving the page. Anyone can open it and draw. Analyse asks for a free account in a box over the map,
// then the map is made right here. Free and Pro see the same app; Free just has fewer things unlocked.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import FFLogo from './FFLogo.jsx';
import AuthForm from './AuthForm.jsx';
import { MapTools, searchPlaces } from './FFMapHero.jsx';
import { attachDrawer, clearDraft, loadDraft, outlineArea, outlineProblem, saveDraft } from './drawPitch.js';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { FF } from '../config/fieldfalcon.js';
import './ff.css';

const IRELAND = [53.4, -8.0];
const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Search © OpenStreetMap contributors';
const POLL_MS = 5000;
const STEPS = [
  [0, 'Fetching the satellite photo'],
  [15000, 'Checking every clear satellite pass'],
  [35000, 'Mapping the health of the turf'],
  [55000, 'Writing your care tips'],
  [80000, 'Putting your map together']
];

export default function FFApp() {
  const nav = useNavigate();
  const [signedIn, setSignedIn] = useState(Boolean(portalAuth.token));
  const [me, setMe] = useState(null);
  // draw: finding and drawing; sending; working: the map is being made; ready; queued; review: the team takes over
  const [stage, setStage] = useState(portalAuth.token ? 'loading' : 'draw');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [corners, setCorners] = useState([]);
  const [locating, setLocating] = useState(false);
  const [authMode, setAuthMode] = useState(null); // null, 'signup' or 'login': the box over the map
  const [analysisId, setAnalysisId] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const mapEl = useRef(null);
  const map = useRef(null);
  const drawer = useRef(null);
  const here = useRef(null);
  const started = useRef(Date.now());
  const submitting = useRef(false);

  // The map, once
  useEffect(() => {
    const mp = L.map(mapEl.current, { zoomControl: false, maxZoom: 20, rotate: false, rotateControl: false }).setView(IRELAND, 7);
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(mp);
    drawer.current = attachDrawer(mp, setCorners);
    map.current = mp;
    const draft = loadDraft();
    if (draft) {
      drawer.current.set(draft.corners);
      mp.fitBounds(L.latLngBounds(draft.corners).pad(0.3), { maxZoom: 19 });
      if (draft.place) setQuery(draft.place);
    }
    // The panel changes size on phones; keep the map filling its box
    const fix = () => mp.invalidateSize();
    window.addEventListener('resize', fix);
    return () => {
      window.removeEventListener('resize', fix);
      drawer.current?.remove();
      mp.remove();
      map.current = null;
    };
  }, []);

  // Keep the outline in this browser while they work, so a refresh or a sign up never loses it
  useEffect(() => {
    if (corners.length === 4) saveDraft(corners, query);
  }, [corners]);

  // Signed in: who they are and where their free map is at
  useEffect(() => {
    if (!signedIn) return;
    wakeServer();
    Promise.all([portalApi('/me'), portalApi('/pitch')])
      .then(([m, p]) => {
        setMe(m);
        if (!query && m.club?.name && !loadDraft()) setQuery(m.club.name);
        if (!submitting.current) showRequest(p.request, true);
      })
      .catch((err) => {
        setError(err.message);
        setStage('draw');
      });
  }, [signedIn]);

  // No drawing while a map is on its way or done; drawing again is a Pro thing for now
  useEffect(() => {
    drawer.current?.enable(stage === 'draw');
  }, [stage]);

  function showRequest(r, first = false) {
    if (!r) return setStage('draw');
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

  // Check back while the map is being made
  useEffect(() => {
    if (stage !== 'working') return undefined;
    const tick = setInterval(() => setElapsed(Date.now() - started.current), 1000);
    const poll = setInterval(() => {
      portalApi('/pitch')
        .then((p) => showRequest(p.request))
        .catch(() => {});
    }, POLL_MS);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [stage]);

  async function runSearch(text) {
    const q = String(text || '').trim();
    if (q.length < 2) return;
    setSearching(true);
    setNote('');
    try {
      const { list, eircodeTown } = await searchPlaces(q);
      setResults(list);
      if (!list.length) setNote('Nothing found. Try your town, then move the map to your pitch.');
      else {
        goTo(list[0]);
        if (eircodeTown) setNote(`That Eircode is in ${eircodeTown}. Find your pitch from there.`);
      }
    } catch (err) {
      setNote(err.message);
    } finally {
      setSearching(false);
    }
  }

  function goTo(place) {
    map.current?.setView([place.lat, place.lon], place.town ? 15 : 18);
  }

  function locate() {
    if (!navigator.geolocation) {
      setNote('This browser cannot share your location. Search for your club, town or Eircode instead.');
      return;
    }
    setLocating(true);
    setNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const ll = [pos.coords.latitude, pos.coords.longitude];
        here.current?.remove();
        here.current = L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f80ed', fillOpacity: 1, interactive: false }).addTo(map.current);
        map.current.setView(ll, 17);
      },
      (err) => {
        setLocating(false);
        setNote(
          err.code === 1
            ? 'No problem. Location is off for this site, so search for your club, town or Eircode instead.'
            : 'We could not find your location just now. Search for your club, town or Eircode instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  // Analyse: a free account first if they have none, then the map is made here
  function analyse() {
    if (outlineProblem(corners)) return;
    if (!portalAuth.token) return setAuthMode('signup');
    submit();
  }

  async function submit() {
    submitting.current = true;
    setStage('sending');
    setError('');
    try {
      const lat = corners.reduce((s, p) => s + p[0], 0) / 4;
      const lon = corners.reduce((s, p) => s + p[1], 0) / 4;
      const { request } = await portalApi('/pitch', { method: 'POST', body: { lat, lon, corners } });
      clearDraft();
      started.current = Date.now();
      showRequest(request, true);
    } catch (err) {
      setError(err.message);
      setStage('draw');
    } finally {
      submitting.current = false;
    }
  }

  // Back from the sign up box: they are logged in, so carry straight on with the map they drew
  function signedUp() {
    setAuthMode(null);
    setSignedIn(true);
    if (corners.length === 4 && !outlineProblem(corners)) submit();
  }

  function logOut() {
    portalAuth.clear();
    setSignedIn(false);
    setMe(null);
    setStage('draw');
  }

  const zoom = (d) => map.current?.setZoom(map.current.getZoom() + d);
  const fitOutline = () => corners.length && map.current?.fitBounds(L.latLngBounds(corners).pad(0.3), { maxZoom: 19 });
  const problem = outlineProblem(corners);
  const area = corners.length === 4 ? Math.round(outlineArea(corners) / 100) * 100 : 0;
  const step = [...STEPS].reverse().find(([at]) => elapsed >= at)?.[1] || STEPS[0][1];

  return (
    <div className="ff ffw">
      <header className="ffw-top">
        <FFLogo href="/" />
        <nav className="ffw-nav">
          {signedIn ? (
            <>
              <span className="ffw-who">{me?.club?.name || 'My pitch'}</span>
              <span className="ffw-plan">Free</span>
              <button type="button" className="ff-linkbtn" onClick={logOut}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button type="button" className="ff-linkbtn" onClick={() => setAuthMode('login')}>
                Log in
              </button>
              <button type="button" className="ff-btn ff-btn-turf ffw-cta" onClick={() => setAuthMode('signup')}>
                Start free
              </button>
            </>
          )}
        </nav>
      </header>

      <div className="ffw-body">
        <div className={`ffw-map ${stage === 'draw' ? 'drawing' : ''}`}>
          <div className="ffw-leaflet" ref={mapEl} />
          <MapTools onZoom={zoom} onFit={corners.length ? fitOutline : null} onLocate={locate} locating={locating} />
          <form
            className="ffw-search"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query);
            }}
          >
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Club, town, address or Eircode" aria-label="Club, town, address or Eircode" />
            <button className="ff-btn ff-btn-turf" disabled={searching}>
              {searching ? '...' : 'Find'}
            </button>
            {results.length > 1 && (
              <ul className="ffw-results">
                {results.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        goTo(r);
                        setResults([]);
                      }}
                    >
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
          {stage === 'draw' && (
            <span className="ffw-hint">{corners.length < 4 ? `Tap corner ${corners.length + 1} of 4 of your pitch` : problem || 'Drag a corner to fix it'}</span>
          )}
        </div>

        <aside className="ffw-panel">
          {(stage === 'draw' || stage === 'sending') && (
            <>
              <p className="ffw-eyebrow">Main pitch</p>
              <h1>Draw your pitch</h1>
              {note && <p className="ffw-note">{note}</p>}
              <ol className="ffm-steps ffw-steps">
                <li className={results.length || corners.length ? 'done' : ''}>Find your ground and zoom in until you can see the lines</li>
                <li className={corners.length === 4 ? 'done' : ''}>Tap the four corners of the playing surface ({corners.length} of 4)</li>
                <li>Analyse it for this month's turf health</li>
              </ol>
              {corners.length === 4 && !problem && <p className="ffw-small">About {area.toLocaleString('en-IE')} m² marked. Drag any corner to fix it.</p>}
              {corners.length === 4 && problem && <p className="ffw-note ffm-warn">{problem}</p>}
              <div className="ffm-mine-actions">
                <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.undo()} disabled={!corners.length}>
                  Undo
                </button>
                <button type="button" className="ff-btn ff-btn-ghost" onClick={() => drawer.current?.clear()} disabled={!corners.length}>
                  Start again
                </button>
              </div>
              {error && <p className="ff-auth-error" role="alert">{error}</p>}
              <button type="button" className="ff-btn ff-btn-turf ffw-go" disabled={Boolean(problem) || stage === 'sending'} onClick={analyse}>
                {stage === 'sending' ? 'Starting...' : 'Analyse this pitch'}
              </button>
              <PlanList />
            </>
          )}

          {stage === 'loading' && (
            <div className="ffw-state">
              <div className="ff-spinner" />
            </div>
          )}

          {stage === 'working' && (
            <div className="ffw-state">
              <div className="ff-spinner" />
              <h1>Making your map</h1>
              <p className="ffw-step">{step}...</p>
              <p className="ffw-small">This usually takes about a minute. Stay here, or come back later and it will be waiting.</p>
            </div>
          )}

          {stage === 'ready' && (
            <div className="ffw-state">
              <span className="ff-add-tick">✓</span>
              <h1>Your map is ready</h1>
              <p className="ffw-small">See this month's turf health, the weak spots and what to do about them.</p>
              <button type="button" className="ff-btn ff-btn-turf ffw-go" onClick={() => nav(analysisId ? `/portal/report/${analysisId}` : '/portal')}>
                Open my map
              </button>
              <Link to="/portal" className="ffw-small">
                Go to my season overview
              </Link>
            </div>
          )}

          {stage === 'queued' && (
            <div className="ffw-state">
              <h1>You are in the queue</h1>
              <p className="ffw-small">Lots of clubs asked for maps today, so yours will be made first thing tomorrow. It will be waiting here.</p>
            </div>
          )}

          {stage === 'review' && (
            <div className="ffw-state">
              <h1>We are taking a closer look</h1>
              <p className="ffw-small">
                Our team will finish your map by hand within a day. Questions? Email <a href={`mailto:${FF.email}`}>{FF.email}</a>
              </p>
            </div>
          )}
        </aside>
      </div>

      {authMode && (
        <div className="ffw-modal-back" onClick={() => setAuthMode(null)}>
          <div className="ffw-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="ffd-offer-x" onClick={() => setAuthMode(null)} aria-label="Close">
              ×
            </button>
            <AuthForm
              key={authMode}
              mode={authMode}
              onMode={setAuthMode}
              onDone={signedUp}
              compact
              clubName={query && !/^\w\d[\dw]/i.test(query) ? query.slice(0, 120) : ''}
              intro={
                authMode === 'signup'
                  ? corners.length === 4
                    ? 'Your pitch is drawn. Make a free account and we will analyse it straight away. No card needed.'
                    : 'Free for one pitch or course. No card needed.'
                  : 'Log in and carry on where you are.'
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}

// What Free has and what Pro adds, shown plainly rather than as a sales pitch
function PlanList() {
  return (
    <div className="ffw-plans">
      <div>
        <strong>Free</strong>
        <span>One pitch, this month's turf health, weak spots and tips</span>
      </div>
      <div className="locked">
        <strong>Pro 🔒</strong>
        <span>Every month, more pitches and greens, alerts and PDF reports</span>
      </div>
    </div>
  );
}
