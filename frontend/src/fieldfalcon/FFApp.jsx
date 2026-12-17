// oramara/frontend/src/fieldfalcon/FFApp.jsx
// The FieldFalcon app: one full width map where people find their ground, draw it and get its turf health,
// without ever leaving the page. Anyone can open it and draw. Analyse asks for a free account in a box over the map,
// then the map is made right here. Free and Pro see the same app; Free just has fewer things unlocked.
//
// The ground is drawn like the admin map: the main pitch, goalmouths worked out from it, areas to leave out
// (a stand, dugouts, a path) and the whole grounds. Other pitches can be drawn and saved too; Pro measures them.
// Once the free map is made its results show on the same map, with the side panel explaining them (AppResults).
import { useEffect, useRef, useState } from 'react';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import FFLogo from './FFLogo.jsx';
import AuthForm from './AuthForm.jsx';
import AppResults from './AppResults.jsx';
import { MapTools, searchPlaces } from './FFMapHero.jsx';
import { STYLES, attachDrawer, clearDraft, emptyLayout, loadDraft, outlineArea, outlineProblem, saveDraft } from './drawPitch.js';
import { GOAL_SIZE, goalmouthBoxes } from './goalmouths.js';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { FF } from '../config/fieldfalcon.js';
import './ff.css';
import Loader from '../components/Loader.jsx';

const IRELAND = [53.4, -8.0];
const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Search © OpenStreetMap contributors';
const POLL_MS = 5000;
const MAX_LEAVE = 4;
const MAX_EXTRAS = 4;
const STEPS = [
  [0, 'Fetching the satellite photo'],
  [15000, 'Checking every clear satellite pass'],
  [35000, 'Measuring the goalmouths up close'],
  [55000, 'Mapping the health of the turf'],
  [75000, 'Writing your care tips'],
  [95000, 'Putting your map together']
];
const SPORTS = [
  ['gaa', 'GAA'],
  ['soccer', 'Soccer'],
  ['rugby', 'Rugby'],
  ['golf', 'Golf']
];
const PITCH_NAMES = ['Training pitch', 'Juvenile pitch', 'Pitch 4', 'Pitch 5'];
const GREEN_NAMES = ['Practice green', 'Green 2', 'Green 3', 'Green 4'];
const MADE = ['working', 'ready', 'queued', 'review'];

const newId = () => Math.random().toString(36).slice(2, 9);
const bounds = (pts) => L.latLngBounds(pts).pad(0.3);

export default function FFApp() {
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
  const [layout, setLayout] = useState(emptyLayout);
  const [editing, setEditing] = useState('main'); // which box takes taps: main, grounds, leave:<id>, extra:<id> or null
  const [pickedSport, setPickedSport] = useState('gaa');
  const [hasGround, setHasGround] = useState(false); // the club's ground is saved on the server
  const [saveNote, setSaveNote] = useState('');
  const [locating, setLocating] = useState(false);
  const [authMode, setAuthMode] = useState(null); // null, 'signup' or 'login': the box over the map
  const [analysisId, setAnalysisId] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [showLayer, setShowLayer] = useState(true); // the analysis over the map, on or off
  const [mapBox, setMapBox] = useState(null); // the box over the map that holds the meter and the key
  const mapEl = useRef(null);
  const map = useRef(null);
  const drawer = useRef(null); // the main pitch
  const shapes = useRef({}); // every other box, by key
  const goalLayer = useRef(null);
  const here = useRef(null);
  const started = useRef(Date.now());
  const submitting = useRef(false);
  const editingRef = useRef(editing);
  const lastSaved = useRef('');

  const sport = me?.club?.type || pickedSport;
  const frozen = MADE.includes(stage) || stage === 'sending' || stage === 'loading'; // the measured ground cannot change
  const greens = sport === 'golf';
  const mainWord = greens ? 'green' : 'pitch';
  editingRef.current = editing;

  // The map, once
  useEffect(() => {
    const mp = L.map(mapEl.current, { zoomControl: false, maxZoom: 20, rotate: false, rotateControl: false }).setView(IRELAND, 7);
    L.tileLayer(TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(mp);
    goalLayer.current = L.layerGroup().addTo(mp);
    drawer.current = attachDrawer(mp, setCorners, { style: STYLES.main });
    map.current = mp;
    const draft = loadDraft();
    if (draft) {
      drawer.current.set(draft.corners);
      setLayout(draft.layout);
      mp.fitBounds(bounds(draft.corners), { maxZoom: 19 });
      if (draft.place) setQuery(draft.place);
    }
    // The panel changes size on phones; keep the map filling its box
    const fix = () => mp.invalidateSize();
    window.addEventListener('resize', fix);
    return () => {
      window.removeEventListener('resize', fix);
      Object.values(shapes.current).forEach((d) => d.remove());
      shapes.current = {};
      drawer.current?.remove();
      mp.remove();
      map.current = null;
    };
  }, []);

  // Keep the drawing in this browser while they work, so a refresh or a sign up never loses it
  useEffect(() => {
    if (!frozen && corners.length === 4) saveDraft(corners, query, layout);
  }, [corners, layout]);

  // Signed in: who they are, where their free map is at and the ground they saved
  useEffect(() => {
    if (!signedIn) return;
    wakeServer();
    Promise.all([portalApi('/me'), portalApi('/pitch'), portalApi('/ground')])
      .then(([m, p, g]) => {
        setMe(m);
        if (!query && m.club?.name && !loadDraft()) setQuery(m.club.name);
        if (submitting.current) return;
        if (g.ground?.main) {
          const { main, ...rest } = g.ground;
          drawer.current?.set(main);
          setLayout({ ...emptyLayout(), ...rest });
          lastSaved.current = JSON.stringify(rest.extras || []);
          setHasGround(true);
          map.current?.fitBounds(bounds([main, ...(rest.extras || []).map((x) => x.corners)].flat()), { maxZoom: 19 });
        }
        showRequest(p.request, true);
      })
      .catch((err) => {
        setError(err.message);
        setStage('draw');
      });
  }, [signedIn]);

  // Every box other than the main pitch gets its own drawing tool on the map, made and removed with the list
  useEffect(() => {
    const mp = map.current;
    if (!mp) return;
    const want = {
      ...(layout.grounds.length || editing === 'grounds' ? { grounds: { style: STYLES.grounds, label: '', corners: layout.grounds } } : {}),
      ...Object.fromEntries(layout.leaveOut.map((x, i) => [`leave:${x.id}`, { style: STYLES.leave, label: `Left out ${i + 1}`, corners: x.corners }])),
      ...Object.fromEntries(layout.extras.map((x) => [`extra:${x.id}`, { style: STYLES.extra, label: `${x.label} · Pro`, corners: x.corners }]))
    };
    for (const key of Object.keys(shapes.current)) {
      if (!want[key]) {
        shapes.current[key].remove();
        delete shapes.current[key];
      }
    }
    for (const [key, w] of Object.entries(want)) {
      if (!shapes.current[key]) {
        shapes.current[key] = attachDrawer(mp, (pts) => updateBox(key, pts), { style: w.style, label: w.label });
        if (w.corners.length) shapes.current[key].set(w.corners);
      } else shapes.current[key].label(w.label);
    }
  }, [layout, editing]);

  // Which box takes taps, and which can still be dragged. Other pitches stay editable after the free map.
  useEffect(() => {
    drawer.current?.enable(editing === 'main' && !frozen);
    drawer.current?.lock(frozen);
    for (const [key, d] of Object.entries(shapes.current)) {
      const open = key.startsWith('extra:') ? stage !== 'loading' && stage !== 'sending' : !frozen;
      d.enable(editing === key && open);
      d.lock(!open);
    }
  }, [editing, stage, layout]);

  // The goalmouths, worked out from the main pitch as it is drawn
  useEffect(() => {
    const g = goalLayer.current;
    if (!g) return;
    g.clearLayers();
    if (!layout.goals || corners.length !== 4 || outlineProblem(corners)) return;
    goalmouthBoxes(corners, sport).forEach((box) =>
      L.polygon(box.polygon, { color: '#ffffff', weight: 2, dashArray: '4 4', fillOpacity: 0.08, interactive: false }).addTo(g)
    );
  }, [corners, layout.goals, sport]);

  // Other pitches drawn after the free map are saved to the club's ground as they change
  useEffect(() => {
    if (!signedIn || !hasGround || !MADE.includes(stage)) return undefined;
    const done = layout.extras.filter((x) => x.corners.length === 4);
    const text = JSON.stringify(done);
    if (text === lastSaved.current) return undefined;
    const t = setTimeout(() => {
      setSaveNote('Saving...');
      portalApi('/ground', { method: 'PUT', body: { extras: done } })
        .then(() => {
          lastSaved.current = text;
          setSaveNote('Saved');
        })
        .catch((err) => setSaveNote(err.message));
    }, 700);
    return () => clearTimeout(t);
  }, [layout.extras, signedIn, hasGround, stage]);

  function updateBox(key, pts) {
    const [kind, id] = key.split(':');
    setLayout((l) => {
      if (kind === 'grounds') return { ...l, grounds: pts };
      if (kind === 'leave') return { ...l, leaveOut: l.leaveOut.map((x) => (x.id === id ? { ...x, corners: pts } : x)) };
      return { ...l, extras: l.extras.map((x) => (x.id === id ? { ...x, corners: pts } : x)) };
    });
    // A finished box hands the taps back
    if (pts.length === 4 && editingRef.current === key) setEditing(null);
  }

  function addLeave() {
    const id = newId();
    setLayout((l) => ({ ...l, leaveOut: [...l.leaveOut, { id, corners: [] }] }));
    setEditing(`leave:${id}`);
  }

  function addExtra() {
    const id = newId();
    const names = greens ? GREEN_NAMES : PITCH_NAMES;
    setLayout((l) => {
      const label = names.find((n) => !l.extras.some((x) => x.label === n)) || `Pitch ${l.extras.length + 2}`;
      return { ...l, extras: [...l.extras, { id, label, corners: [] }] };
    });
    setEditing(`extra:${id}`);
  }

  function removeBox(key) {
    const [kind, id] = key.split(':');
    setLayout((l) =>
      kind === 'grounds'
        ? { ...l, grounds: [] }
        : kind === 'leave'
          ? { ...l, leaveOut: l.leaveOut.filter((x) => x.id !== id) }
          : { ...l, extras: l.extras.filter((x) => x.id !== id) }
    );
    if (editing === key) setEditing(frozen ? null : 'main');
  }

  const renameExtra = (id, label) => setLayout((l) => ({ ...l, extras: l.extras.map((x) => (x.id === id ? { ...x, label: label.slice(0, 40) } : x)) }));

  function showRequest(r, first = false) {
    if (!r) return setStage('draw');
    setEditing(null);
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

  // Only finished boxes are sent; one still being drawn is left behind
  const finished = (l) => ({
    goals: l.goals,
    leaveOut: l.leaveOut.filter((x) => x.corners.length === 4),
    grounds: l.grounds.length === 4 ? l.grounds : [],
    extras: l.extras.filter((x) => x.corners.length === 4)
  });

  async function submit() {
    submitting.current = true;
    setStage('sending');
    setError('');
    try {
      const lat = corners.reduce((s, p) => s + p[0], 0) / 4;
      const lon = corners.reduce((s, p) => s + p[1], 0) / 4;
      const sent = finished(layout);
      const { request } = await portalApi('/pitch', { method: 'POST', body: { lat, lon, corners, layout: sent } });
      clearDraft();
      setLayout(sent);
      lastSaved.current = JSON.stringify(sent.extras);
      setHasGround(true);
      started.current = Date.now();
      showRequest(request, true);
    } catch (err) {
      setError(err.message);
      setStage('draw');
    } finally {
      submitting.current = false;
    }
  }

  // Back from the sign up box: they are logged in, so carry straight on with the ground they drew
  function signedUp() {
    setAuthMode(null);
    setSignedIn(true);
    if (corners.length === 4 && !outlineProblem(corners)) submit();
  }

  function logOut() {
    portalAuth.clear();
    setSignedIn(false);
    setMe(null);
    setHasGround(false);
    setStage('draw');
    setEditing('main');
  }

  const zoom = (d) => map.current?.setZoom(map.current.getZoom() + d);
  const fitOutline = () => corners.length && map.current?.fitBounds(bounds(corners), { maxZoom: 19 });
  const problem = outlineProblem(corners);
  const area = corners.length === 4 ? Math.round(outlineArea(corners) / 100) * 100 : 0;
  const step = [...STEPS].reverse().find(([at]) => elapsed >= at)?.[1] || STEPS[0][1];
  const goalsPossible = Boolean(GOAL_SIZE[sport]);
  const canAddExtras = stage === 'draw' || (MADE.includes(stage) && hasGround);

  // What the hint over the map says for the box being drawn
  function hint() {
    if (!editing) return '';
    const [kind, id] = editing.split(':');
    if (kind === 'main') {
      if (frozen) return '';
      return corners.length < 4 ? `Tap corner ${corners.length + 1} of 4 of your main ${mainWord}` : problem || 'Drag a corner to fix it';
    }
    const n =
      kind === 'grounds'
        ? layout.grounds.length
        : (kind === 'leave' ? layout.leaveOut : layout.extras).find((x) => x.id === id)?.corners.length || 0;
    if (n >= 4) return '';
    if (kind === 'grounds') return `Tap the 4 corners of your whole grounds (${n} of 4)`;
    if (kind === 'leave') return `Tap 4 corners around the area to leave out (${n} of 4)`;
    const x = layout.extras.find((e) => e.id === id);
    return `Tap the 4 corners of ${x?.label || 'the pitch'} (${n} of 4)`;
  }
  const hintText = hint();

  const mainRow = (
    <GroundRow
      color={STYLES.main.color}
      title={`Main ${mainWord}`}
      active={editing === 'main' && !frozen}
      status={frozen ? (stage === 'ready' ? 'Measured' : 'Measuring') : corners.length === 4 && !problem ? `${area.toLocaleString('en-IE')} m²` : `${corners.length} of 4 corners`}
      onPick={frozen ? null : () => setEditing('main')}
    >
      {!frozen && editing === 'main' && (
        <div className="ffw-row-actions">
          <button type="button" className="ff-linkbtn" onClick={() => drawer.current?.undo()} disabled={!corners.length}>
            Undo
          </button>
          <button type="button" className="ff-linkbtn" onClick={() => drawer.current?.clear()} disabled={!corners.length}>
            Start again
          </button>
        </div>
      )}
    </GroundRow>
  );

  const groundList = (
    <div className="ffw-ground">
      {mainRow}

      {goalsPossible && (
        <GroundRow color="#ffffff" dashed title="Goalmouths" status={layout.goals ? (frozen ? 'Measured up close' : 'Both ends, up close') : 'Off'}>
          {!frozen && (
            <label className="ffw-check">
              <input type="checkbox" checked={layout.goals} onChange={(e) => setLayout((l) => ({ ...l, goals: e.target.checked }))} />
              Measure both goalmouths from a closer photo
            </label>
          )}
        </GroundRow>
      )}

      {(!frozen || layout.leaveOut.length > 0) && (
        <GroundRow color={STYLES.leave.color} title="Leave out" status={layout.leaveOut.length ? `${layout.leaveOut.length} area${layout.leaveOut.length > 1 ? 's' : ''}` : 'Optional'}>
          {layout.leaveOut.map((x, i) => (
            <BoxLine
              key={x.id}
              text={`Area ${i + 1}${x.corners.length < 4 ? ` (${x.corners.length} of 4)` : ''}`}
              active={editing === `leave:${x.id}`}
              onPick={frozen ? null : () => setEditing(`leave:${x.id}`)}
              onRemove={frozen ? null : () => removeBox(`leave:${x.id}`)}
            />
          ))}
          {!frozen && layout.leaveOut.length < MAX_LEAVE && (
            <button type="button" className="ffw-add" onClick={addLeave} disabled={corners.length < 4}>
              + Leave out a stand, dugouts or a path
            </button>
          )}
        </GroundRow>
      )}

      {(!frozen || layout.grounds.length === 4) && (
        <GroundRow color={STYLES.grounds.color} dashed title="Whole grounds" status={layout.grounds.length === 4 ? 'Marked' : 'Optional'}>
          {layout.grounds.length > 0 || editing === 'grounds' ? (
            <BoxLine
              text={layout.grounds.length === 4 ? 'Fences, stands and car park' : `${layout.grounds.length} of 4 corners`}
              active={editing === 'grounds'}
              onPick={frozen ? null : () => setEditing('grounds')}
              onRemove={frozen ? null : () => removeBox('grounds')}
            />
          ) : (
            !frozen && (
              <button type="button" className="ffw-add" onClick={() => setEditing('grounds')} disabled={corners.length < 4}>
                + Mark the whole grounds
              </button>
            )
          )}
        </GroundRow>
      )}

      {canAddExtras && (
        <GroundRow color={STYLES.extra.color} title={greens ? 'Other greens' : 'Other pitches'} badge="Pro" status={layout.extras.length ? `${layout.extras.length} saved` : ''}>
          {layout.extras.map((x) => (
            <div key={x.id} className={`ffw-box ${editing === `extra:${x.id}` ? 'on' : ''}`}>
              <input value={x.label} onChange={(e) => renameExtra(x.id, e.target.value)} aria-label="Name of this pitch" />
              {x.corners.length < 4 && (
                <button type="button" className="ff-linkbtn" onClick={() => setEditing(`extra:${x.id}`)}>
                  {x.corners.length} of 4
                </button>
              )}
              <button type="button" className="ffw-x" onClick={() => removeBox(`extra:${x.id}`)} aria-label={`Remove ${x.label}`}>
                ×
              </button>
            </div>
          ))}
          {layout.extras.length < MAX_EXTRAS && (
            <button type="button" className="ffw-add" onClick={addExtra} disabled={corners.length < 4}>
              + Add {greens ? 'a green' : 'a training or juvenile pitch'}
            </button>
          )}
          <p className="ffw-small">
            Saved with your ground. Free measures your main {mainWord}; Pro measures every {mainWord} every month.
            {saveNote && MADE.includes(stage) ? ` ${saveNote}.` : ''}
          </p>
        </GroundRow>
      )}
    </div>
  );

  return (
    <div className="ff ffw">
      <header className="ffw-top">
        <FFLogo href="/" />
        <nav className="ffw-nav">
          {signedIn ? (
            <>
              <span className="ffw-who">{me?.club?.name || 'My ground'}</span>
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
        <div className={`ffw-map ${hintText ? 'drawing' : ''}`} ref={setMapBox}>
          <div className="ffw-leaflet" ref={mapEl} />
          <MapTools
            onZoom={zoom}
            onFit={corners.length ? fitOutline : null}
            onLocate={locate}
            locating={locating}
            layer={showLayer}
            onLayer={stage === 'ready' && analysisId ? () => setShowLayer((x) => !x) : null}
          />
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
          {hintText && <span className="ffw-hint">{hintText}</span>}
        </div>

        <aside className="ffw-panel">
          {(stage === 'draw' || stage === 'sending') && (
            <>
              <p className="ffw-eyebrow">My ground</p>
              <h1>Draw your ground</h1>
              {note && <p className="ffw-note">{note}</p>}
              {corners.length < 4 && (
                <p className="ffw-small">Find your ground, zoom in until you can see the lines, then tap the four corners of the playing surface.</p>
              )}
              {!signedIn && (
                <div className="ffw-sports" role="radiogroup" aria-label="What do you look after?">
                  {SPORTS.map(([id, label]) => (
                    <button key={id} type="button" role="radio" aria-checked={pickedSport === id} className={pickedSport === id ? 'on' : ''} onClick={() => setPickedSport(id)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {groundList}
              {corners.length === 4 && problem && <p className="ffw-note ffm-warn">{problem}</p>}
              {error && <p className="ff-auth-error" role="alert">{error}</p>}
              <button type="button" className="ff-btn ff-btn-turf ffw-go" disabled={Boolean(problem) || stage === 'sending'} onClick={analyse}>
                {stage === 'sending' ? 'Starting...' : `Analyse my ${mainWord}`}
              </button>
              <PlanList />
            </>
          )}

          {stage === 'loading' && (
            <div className="ffw-state">
              <Loader label="Loading your pitch" />
            </div>
          )}

          {stage === 'working' && (
            <div className="ffw-state">
              <Loader size="small" className="loader-big" />
              <h1>Making your map</h1>
              <p className="ffw-step">{step}...</p>
              <p className="ffw-small">This usually takes a minute or two. Stay here, or come back later and it will be waiting.</p>
            </div>
          )}

          {stage === 'ready' && analysisId && (
            <AppResults
              analysisId={analysisId}
              mapRef={map}
              mapBox={mapBox}
              showLayer={showLayer}
              pro={me?.access?.status === 'active'}
              upgradeRequested={Boolean(me?.access?.upgradeRequestedAt)}
            />
          )}

          {stage === 'ready' && !analysisId && (
            <div className="ffw-state">
              <h1>Your map is ready</h1>
              <button type="button" className="ff-btn ff-btn-turf ffw-go" onClick={() => window.location.reload()}>
                Show it
              </button>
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

          {MADE.includes(stage) && hasGround && (
            <>
              <p className="ffw-eyebrow">My ground</p>
              {groundList}
            </>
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
              sport={pickedSport}
              clubName={query && !/^\w\d[\dw]/i.test(query) ? query.slice(0, 120) : ''}
              intro={
                authMode === 'signup'
                  ? corners.length === 4
                    ? 'Your ground is drawn. Make a free account and we will analyse it straight away. No card needed.'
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

// One part of the ground in the side panel: a colour key, its name, how it stands and its controls
function GroundRow({ color, dashed = false, title, status, badge, active = false, onPick, children }) {
  const head = (
    <>
      <span className={`ffw-key ${dashed ? 'dashed' : ''}`} style={{ borderColor: color, background: dashed ? 'transparent' : `${color}33` }} />
      <strong>{title}</strong>
      {badge && <span className="ffw-badge">{badge} 🔒</span>}
      {status && <span className="ffw-status">{status}</span>}
    </>
  );
  return (
    <section className={`ffw-part ${active ? 'on' : ''}`}>
      {onPick ? (
        <button type="button" className="ffw-part-head" onClick={onPick}>
          {head}
        </button>
      ) : (
        <div className="ffw-part-head">{head}</div>
      )}
      {children}
    </section>
  );
}

// A drawn box inside a part: tap to draw or fix it, × to remove it
function BoxLine({ text, active, onPick, onRemove }) {
  return (
    <div className={`ffw-box ${active ? 'on' : ''}`}>
      {onPick ? (
        <button type="button" className="ffw-box-name" onClick={onPick}>
          {text}
        </button>
      ) : (
        <span className="ffw-box-name">{text}</span>
      )}
      {onRemove && (
        <button type="button" className="ffw-x" onClick={onRemove} aria-label={`Remove ${text}`}>
          ×
        </button>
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
        <span>Your main pitch and goalmouths, this month's turf health, weak spots and tips</span>
      </div>
      <div className="locked">
        <strong>Pro 🔒</strong>
        <span>Every pitch every month, alerts and PDF reports</span>
      </div>
    </div>
  );
}
