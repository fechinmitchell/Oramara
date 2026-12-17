// oramara/frontend/src/pages/admin/CourseAnalysis.jsx
// Golf course hole by hole: find the course and its holes on the map, fix any hole by hand, then measure every
// tee, fairway and green from the aerial photo, one hole at a time. Opens the printable course report.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import L from '../../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { api } from '../../api.js';
import {
  SPOTS, BUNKER_SPOTS, KIND_LABEL, KIND_ORDER, KIND_STYLE, BAND, bandOf, scoreColour, areaM2, centreOf, badgeSpot, holePoints, fmtM2,
  holeRanges
} from '../../config/course.js';
import './analysis.css';
import './course.css';
import Select from '../../components/Select.jsx';
import Loader from '../../components/Loader.jsx';

const IRELAND = [53.4, -8.0];
const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Course data © OpenStreetMap contributors';
const GOLD = '#d9b25a';

const DRAW_HINT = {
  green: 'Click round the edge of the green. Click the first point or press Finish to close it.',
  tee: 'Click round the tee box. Click the first point or press Finish to close it.',
  fairway: 'Click round the fairway. Click the first point or press Finish to close it.',
  bunker: 'Click round the bunker. Click the first point or press Finish to close it.',
  outline: 'Click round the whole course. Click the first point or press Finish to close it.'
};

// Length in metres of a [[lat, lon]] line
function lineLength(line) {
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const k = Math.cos((line[i][0] * Math.PI) / 180);
    s += Math.hypot((line[i][0] - line[i - 1][0]) * 111320, (line[i][1] - line[i - 1][1]) * 111320 * k);
  }
  return Math.round(s);
}

// A hole drawn by hand gets a line from its first tee (or the far end of its fairway) to the green
function withLine(h) {
  if (h.line?.length >= 2 && !h.autoLine) return h;
  if (!h.green) return h;
  const g = centreOf(h.green);
  let start = h.tees[0] ? centreOf(h.tees[0]) : null;
  if (!start && h.fairways[0]) {
    const far = (p) => Math.hypot(p[0] - g[0], (p[1] - g[1]) * 0.6);
    start = h.fairways[0].reduce((a, p) => (far(p) > far(a) ? p : a), h.fairways[0][0]);
  }
  if (!start) return h;
  const line = [start, g];
  return { ...h, line, autoLine: true, lengthM: lineLength(line) };
}

export default function CourseAnalysis() {
  const { leadId } = useParams();
  const [params, setParams] = useSearchParams();
  const courseParam = params.get('course');

  const mapEl = useRef(null);
  const map = useRef(null);
  const baseLayer = useRef(null);
  const overlayLayer = useRef(null);
  const drawLayer = useRef(null);
  const drawRef = useRef(null);
  const orderRef = useRef(null);
  const stopRef = useRef(false);
  const fitWanted = useRef(false); // fit the map to the whole course after a load or a search

  const [lead, setLead] = useState(null);
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(null);
  const [label, setLabel] = useState('');
  const [layout, setLayout] = useState({ outline: null, holes: [], hazards: [], source: null, clubhouse: null, scorecard: null });
  const [surfaces, setSurfaces] = useState([]);
  const [summary, setSummary] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState(null);
  const [draw, setDraw] = useState(null); // { kind, hole, points }
  const [progress, setProgress] = useState(null); // { done, total, current }
  const [showOverlay, setShowOverlay] = useState(true);
  const [picked, setPicked] = useState(() => new Set()); // holes ticked for analysis and the report; none ticked means all
  const [order, setOrder] = useState(null); // numbering by clicking: the holes clicked so far, in playing order
  const [numbering, setNumbering] = useState(null); // what the last scorecard match found: { missing, extra }
  const [numberingOpen, setNumberingOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [state, setState] = useState({ busy: '', msg: '', error: '' });

  const holes = layout.holes;
  const hole = holes.find((h) => h.n === selected) || null;
  const holeSummary = (n) => summary?.holes?.find((h) => h.n === n) || null;
  const say = (msg, busy = '') => setState({ busy, msg, error: '' });
  const fail = (err) => setState({ busy: '', msg: '', error: err.message || String(err) });

  // ---------- Loading ----------

  function applyFull(data) {
    const c = data.course;
    setCourseId(c.id);
    setLabel(c.label || data.lead?.name || '');
    setLayout({ outline: c.outline, holes: c.holes || [], hazards: c.hazards || [], source: c.source, clubhouse: c.clubhouse || null, scorecard: c.scorecard || null });
    setSurfaces(data.surfaces || []);
    setSummary(c.summary || null);
    setIsSaved(c.saved);
    setDirty(false);
  }

  const loadList = () => api(`/courses?lead_id=${leadId}`).then((list) => (setCourses(list), list)).catch(() => []);

  useEffect(() => {
    api(`/leads/${leadId}`)
      .then((l) => {
        setLead(l);
        setLabel((s) => s || l.name);
      })
      .catch(fail);
  }, [leadId]);

  // Open the course named in the address, else the club's newest course, else find it on the map
  useEffect(() => {
    if (!lead || !map.current) return;
    let cancelled = false;
    (async () => {
      const list = await loadList();
      if (cancelled) return;
      const id = courseParam || list[0]?.id;
      if (id) {
        if (Number(id) === courseId) return;
        say('Loading the course...', 'load');
        try {
          const data = await api(`/courses/${id}`);
          if (cancelled) return;
          fitWanted.current = true;
          applyFull(data);
          if (!courseParam) setParams({ course: String(data.course.id) }, { replace: true });
          say('');
        } catch (err) {
          fail(err);
        }
      } else if (lead.lat && lead.lon && !holes.length) {
        findCourse();
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id, courseParam, map.current]);

  // ---------- The map ----------

  useEffect(() => {
    if (!lead || map.current) return;
    const hasPin = lead.lat && lead.lon;
    const m = L.map(mapEl.current, { zoomControl: true, maxZoom: 20, rotateControl: false }).setView(hasPin ? [lead.lat, lead.lon] : IRELAND, hasPin ? 15 : 7);
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    overlayLayer.current = L.layerGroup().addTo(m);
    baseLayer.current = L.layerGroup().addTo(m);
    drawLayer.current = L.layerGroup().addTo(m);

    // Drawing: each click adds a corner. Leaflet does not send a click after a drag, so the map still pans.
    m.on('click', (e) => {
      const d = drawRef.current;
      if (!d) return;
      d.points = [...d.points, [e.latlng.lat, e.latlng.lng]];
      setDraw({ ...d });
    });
    map.current = m;
    setState((s) => ({ ...s })); // let the loading effect see the map
    return () => {
      clearTimeout(m.scrollWheelZoom?._timer);
      m.scrollWheelZoom?.disable();
      m.stop();
      m.remove();
      map.current = null;
    };
  }, [lead?.id]);

  // Keep the draw state where the map click handler can reach it
  useEffect(() => {
    drawRef.current = draw;
    const m = map.current;
    if (!m) return;
    if (draw) m.doubleClickZoom.disable();
    else m.doubleClickZoom.enable();
    drawLayer.current.clearLayers();
    if (!draw || !draw.points.length) return;
    const style = draw.kind === 'outline' ? { color: GOLD, weight: 2, dashArray: '8 6' } : { ...KIND_STYLE[draw.kind], dashArray: '5 5' };
    L.polyline(draw.points, style).addTo(drawLayer.current);
    draw.points.forEach((p, i) => {
      const dot = L.circleMarker(p, { radius: i === 0 ? 7 : 4, color: '#10181a', weight: 1.5, fillColor: i === 0 ? GOLD : '#ffffff', fillOpacity: 1 });
      if (i === 0) {
        dot.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          finishDraw();
        });
        dot.bindTooltip('Click to close', { direction: 'top' });
      }
      dot.addTo(drawLayer.current);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);

  // Escape stops drawing, Enter closes the shape
  useEffect(() => {
    const onKey = (e) => {
      if (!drawRef.current) return;
      if (e.key === 'Escape') cancelDraw();
      if (e.key === 'Enter') finishDraw();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The course: outline, every hole's surfaces, number badges and the measured colours
  useEffect(() => {
    const m = map.current;
    if (!m || !baseLayer.current) return;
    baseLayer.current.clearLayers();
    overlayLayer.current.clearLayers();

    if (layout.outline?.length >= 3) {
      L.polygon(layout.outline, { color: GOLD, weight: 2, dashArray: '8 6', fill: false, interactive: false }).addTo(baseLayer.current);
    }
    (layout.hazards || []).forEach((p) =>
      L.polygon(p, { color: '#f1e3b5', weight: 1, opacity: 0.5, fill: false, interactive: false }).addTo(baseLayer.current)
    );

    if (showOverlay) {
      surfaces.forEach((s) => {
        if (!s.overlay || !s.bounds) return;
        const dim = selected && s.hole !== selected;
        L.imageOverlay(s.overlay, s.bounds, { opacity: dim ? 0.45 : 0.9, interactive: false }).addTo(overlayLayer.current);
      });
    }

    holes.forEach((h) => {
      const dim = selected && h.n !== selected;
      const pick = () => {
        if (drawRef.current) return;
        if (orderRef.current) return setOrder((o) => (o.includes(h.n) ? o.filter((x) => x !== h.n) : [...o, h.n]));
        setSelected(h.n);
      };
      const tip = (kind) => {
        const hs = holeSummary(h.n);
        const part = hs?.[kind];
        return `Hole ${h.n} ${KIND_LABEL[kind].toLowerCase()}${part ? `: ${part.score}` : ''}`;
      };
      const add = (poly, kind) => {
        if (!poly?.length) return;
        const style = { ...KIND_STYLE[kind], opacity: dim ? 0.4 : 1, fillOpacity: showOverlay && surfaces.length ? 0 : KIND_STYLE[kind].fillOpacity };
        if (h.n === selected) style.weight += 1;
        L.polygon(poly, style).bindTooltip(tip(kind), { sticky: true }).on('click', pick).addTo(baseLayer.current);
      };
      (h.fairways || []).forEach((p) => add(p, 'fairway'));
      (h.bunkers || []).forEach((p) => add(p, 'bunker'));
      (h.tees || []).forEach((p) => add(p, 'tee'));
      add(h.green, 'green');
      if (h.line?.length >= 2) {
        L.polyline(h.line, { color: '#ffffff', weight: 1.5, opacity: dim ? 0.3 : 0.75, dashArray: '3 6', interactive: false }).addTo(baseLayer.current);
      }
      const spot = badgeSpot(h);
      if (spot) {
        const hs = holeSummary(h.n);
        const pos = order ? order.indexOf(h.n) : -1;
        const bg = order ? (pos >= 0 ? GOLD : '#10181a') : hs && Number.isFinite(hs.score) ? scoreColour(hs.score) : '#10181a';
        const text = order ? (pos >= 0 ? pos + 1 : '?') : h.n;
        L.marker(spot, {
          icon: L.divIcon({
            className: 'hole-badge-wrap',
            html: `<span class="hole-badge ${h.n === selected ? 'is-selected' : ''} ${order && pos < 0 ? 'is-waiting' : ''}" style="background:${bg}">${text}</span>`,
            iconSize: [26, 26],
            iconAnchor: [13, 30]
          }),
          zIndexOffset: h.n === selected ? 1000 : 0
        })
          .on('click', pick)
          .addTo(baseLayer.current);
      }
    });

    // Fit the whole course once after it loads or is found
    if (fitWanted.current && (layout.outline?.length || holes.length)) {
      fitWanted.current = false;
      const pts = layout.outline?.length ? layout.outline : holes.flatMap(holePoints);
      if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, surfaces, summary, selected, showOverlay, order]);

  useEffect(() => {
    orderRef.current = order;
  }, [order]);

  // Zoom to the hole that is picked
  useEffect(() => {
    if (!map.current || !hole) return;
    const pts = holePoints(hole);
    if (pts.length) map.current.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 19 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // ---------- Finding and saving ----------

  async function findCourse() {
    const c = lead?.lat && lead?.lon ? [lead.lat, lead.lon] : map.current ? [map.current.getCenter().lat, map.current.getCenter().lng] : null;
    if (!c) return;
    if (courseId && surfaces.length && !confirm('Find the holes again from the map? Holes whose shapes change lose their results.')) return;
    say('Reading the course from OpenStreetMap: outline, holes, tees, fairways, greens and bunkers...', 'find');
    try {
      const found = await api(`/courses/find?lat=${c[0]}&lon=${c[1]}&lead_id=${leadId}`);
      if (!found.holes.length) {
        fitWanted.current = true;
        setLayout((l) => ({ ...l, outline: found.outline || l.outline }));
        return say(
          found.outline
            ? 'The course outline is on the map but no holes are mapped yet. Use Add a hole to draw each green, fairway and tee.'
            : 'No golf course found on the map here. Move the map to the course and press Find holes, or add holes by hand.'
        );
      }
      fitWanted.current = true;
      setLayout((l) => ({ outline: found.outline, holes: found.holes, hazards: found.hazards, source: found.source, clubhouse: found.clubhouse || null, scorecard: l.scorecard }));
      setNumbering(null);
      setSurfaces([]);
      setSelected(null);
      setPicked(new Set());
      setDirty(true);
      if (found.name && (!label || label === lead?.name)) setLabel(found.name);
      const c2 = found.counts;
      if (found.holes.some((h) => h.green)) {
        await bunkersFromPhoto(found.holes, true, `Found ${found.holes.length} holes${found.name ? ` at ${found.name}` : ''}. `);
        return;
      }
      say(
        `Found ${found.holes.length} holes${found.name ? ` at ${found.name}` : ''}: ${c2.greens} greens, ${c2.fairways} fairways, ${c2.tees} tees and ${c2.hazards} bunkers or water. ` +
          (found.source === 'osm_holes'
            ? 'Hole numbers follow the walk from the clubhouse. Paste the scorecard under Hole numbers to make them exact.'
            : 'Built from the greens: check each hole, then press Analyse all holes.')
      );
    } catch (err) {
      fail(err);
    }
  }

  // Saves the layout. Returns the course id.
  async function persist() {
    const body = {
      label,
      outline: layout.outline,
      holes: layout.holes.map(({ autoLine, ...h }) => h),
      clubhouse: layout.clubhouse || null,
      scorecard: layout.scorecard || null
    };
    if (!courseId) {
      const data = await api('/courses', {
        method: 'POST',
        body: { ...body, lead_id: Number(leadId), hazards: layout.hazards, source: layout.source || 'drawn' }
      });
      applyFull(data);
      setParams({ course: String(data.course.id) }, { replace: true });
      loadList();
      return data.course.id;
    }
    const data = await api(`/courses/${courseId}`, { method: 'PATCH', body });
    applyFull(data);
    return courseId;
  }

  async function saveLayout() {
    say('Saving...', 'save');
    try {
      await persist();
      say('Layout saved.');
    } catch (err) {
      fail(err);
    }
  }

  async function keep(on) {
    say('Saving...', 'save');
    try {
      const id = dirty || !courseId ? await persist() : courseId;
      const data = await api(`/courses/${id}`, { method: 'PATCH', body: { saved: on, label } });
      applyFull(data);
      loadList();
      say(on ? 'Saved to this club. It shows under Turf analysis.' : 'No longer kept. Unsaved courses are cleared after a week.');
    } catch (err) {
      fail(err);
    }
  }

  async function removeCourse() {
    if (!courseId || !confirm('Delete this course analysis?')) return;
    await api(`/courses/${courseId}`, { method: 'DELETE' });
    setCourseId(null);
    setSurfaces([]);
    setSummary(null);
    setLayout({ outline: null, holes: [], hazards: [], source: null, clubhouse: null, scorecard: null });
    setParams({}, { replace: true });
    loadList();
    say('Course deleted.');
  }

  // ---------- Analysing ----------

  async function analyse(list) {
    const todo = list.filter((n) => {
      const h = holes.find((x) => x.n === n);
      return h && (h.green || h.fairways.length || h.tees.length || h.bunkers?.length);
    });
    if (!todo.length) return say('Draw a green, fairway, tee or bunker for a hole first.');
    stopRef.current = false;
    let id;
    try {
      say('Saving the layout...', 'run');
      id = dirty || !courseId ? await persist() : courseId;
    } catch (err) {
      return fail(err);
    }
    const failed = [];
    for (let i = 0; i < todo.length; i++) {
      if (stopRef.current) break;
      const n = todo[i];
      setProgress({ done: i, total: todo.length, current: n });
      say(`Measuring hole ${n}: the green, fairway, tees and bunkers, each from its own close up photo.`, 'run');
      try {
        const res = await api(`/courses/${id}/holes/${n}/analyse`, { method: 'POST' });
        setSurfaces((prev) => [...prev.filter((s) => s.hole !== n), ...res.surfaces]);
        setSummary(res.summary);
        if (res.surfaces.some((s) => s.error)) failed.push(n);
      } catch (err) {
        failed.push(n);
        if (/reach the FieldFalcon server/.test(err.message)) {
          setProgress(null);
          return fail(err);
        }
      }
    }
    setProgress(null);
    loadList();
    const stopped = stopRef.current;
    say(
      stopped
        ? 'Stopped. Holes measured so far are kept.'
        : failed.length
          ? `Done. Some surfaces on hole${failed.length > 1 ? 's' : ''} ${failed.join(', ')} had no usable photo; the rest are measured.`
          : `Done: ${todo.length} hole${todo.length > 1 ? 's' : ''} measured. Click a hole to see it, or open the course report.`
    );
  }

  // ---------- Editing holes ----------

  function changeHoles(fn, touched = []) {
    setLayout((l) => ({ ...l, holes: fn(l.holes).sort((a, b) => a.n - b.n) }));
    if (touched.length) setSurfaces((s) => s.filter((x) => !touched.includes(x.hole)));
    setDirty(true);
  }

  function updateHole(n, patch, shapeChanged = false) {
    changeHoles((hs) => hs.map((h) => (h.n === n ? (shapeChanged ? withLine({ ...h, ...patch }) : { ...h, ...patch }) : h)), shapeChanged ? [n] : []);
  }

  function renumber(n, to) {
    to = Math.round(Number(to));
    if (!Number.isFinite(to) || to < 1 || to > 99 || to === n) return;
    // Swap when the number is taken, so every hole keeps a number of its own
    changeHoles((hs) => hs.map((h) => (h.n === n ? { ...h, n: to } : h.n === to ? { ...h, n } : h)));
    setSurfaces((s) => s.map((x) => (x.hole === n ? { ...x, hole: to } : x.hole === to ? { ...x, hole: n } : x)));
    setSummary((sm) => (sm ? { ...sm, holes: sm.holes.map((x) => (x.n === n ? { ...x, n: to } : x.n === to ? { ...x, n } : x)) } : sm));
    setPicked((p) => new Set([...p].map((x) => (x === n ? to : x === to ? n : x))));
    setSelected(to);
  }

  // Finds each hole's bunkers in the aerial photo and redraws them from the sand: OpenStreetMap bunkers are often
  // traced from an older photo, smaller than the sand or a few metres off. Bunkers with no clear sand stay as drawn.
  async function bunkersFromPhoto(start = layout.holes, auto = false, intro = '') {
    const strip = ({ autoLine, ...h }) => h;
    const todo = start.filter((h) => h.green || h.bunkers?.length);
    if (!todo.length) return say('Draw the greens first: bunkers are looked for round each green.');
    if (!auto && surfaces.some((x) => x.kind === 'bunker') && !confirm('Redraw the bunkers from the photo? Bunker results on measured holes are cleared and need measuring again.')) return;
    stopRef.current = false;
    const results = {};
    for (let i = 0; i < todo.length; i++) {
      if (stopRef.current) break;
      const h = todo[i];
      setProgress({ done: i, total: todo.length, current: h.n, what: 'Finding bunkers in the photo' });
      say(`Hole ${h.n}: looking for the sand round the green and round each bunker on the map...`, 'align');
      try {
        results[h.n] = await api('/courses/hole-bunkers', { method: 'POST', body: { hole: strip(h) } });
      } catch (err) {
        if (/reach the FieldFalcon server/.test(err.message)) {
          setProgress(null);
          return fail(err);
        }
      }
    }
    setProgress(null);
    const done = Object.keys(results).map(Number);
    if (!done.length) return say(stopRef.current ? 'Stopped. No bunkers were changed.' : 'The photo could not be read just now. Try again in a minute.');
    let redrawn = 0;
    let added = 0;
    let before = 0;
    const oldKeys = new Set();
    const fresh = [];
    const next = start.map((h) => {
      const r = results[h.n];
      if (!r) return h;
      redrawn += r.redrawn;
      added += r.added;
      before += r.before;
      (h.bunkers || []).forEach((b) => oldKeys.add(JSON.stringify(b)));
      fresh.push(...r.bunkers);
      return { ...h, bunkers: r.bunkers };
    });
    setLayout((l) => ({
      ...l,
      holes: next.sort((a, b) => a.n - b.n),
      // Bunkers are also left out of fairway measurements: swap the old ones for the new there too
      hazards: [...(l.hazards || []).filter((p) => !oldKeys.has(JSON.stringify(p))), ...fresh]
    }));
    setSurfaces((list) => list.filter((x) => !(x.kind === 'bunker' && done.includes(x.hole))));
    setDirty(true);
    say(
      `${intro}Bunkers checked against the photo: ${redrawn} of the ${before} on the map redrawn from the sand` +
        `${added ? `, ${added} missing from the map added` : ''}. The rest already sat on the sand or show no clear sand, so they stay as drawn. ` +
        (auto ? 'Check the hole numbers, then press Analyse all holes.' : 'Press Save layout to keep them.')
    );
  }

  // Gives holes new numbers in one go. moves: [{ from, to, par }]. Results, ticks and the summary follow each hole.
  function applyMoves(moves) {
    const to = new Map(moves.map((m) => [m.from, m]));
    const newN = (n) => to.get(n)?.to ?? n;
    changeHoles((hs) => hs.map((h) => (to.has(h.n) ? { ...h, n: to.get(h.n).to, par: to.get(h.n).par || h.par } : h)));
    setSurfaces((s) => s.map((x) => ({ ...x, hole: newN(x.hole) })));
    setSummary((sm) => (sm ? { ...sm, holes: (sm.holes || []).map((x) => ({ ...x, n: newN(x.n) })) } : sm));
    setPicked((p) => new Set([...p].map(newN)));
    setSelected(null);
  }

  // Numbers the holes from the club's scorecard (each hole matched by length and par), or by the walk alone
  async function numberHoles(scorecard) {
    say(scorecard ? 'Matching each hole to the scorecard...' : 'Putting the holes in walking order...', 'number');
    try {
      const res = await api('/courses/order', {
        method: 'POST',
        body: { holes: layout.holes.map(({ autoLine, ...h }) => h), clubhouse: layout.clubhouse, scorecard }
      });
      if (scorecard) setLayout((l) => ({ ...l, scorecard }));
      applyMoves(res.moves);
      setNumbering({ missing: res.missing, extra: res.extra, card: res.card?.length || 0 });
      const changed = res.moves.filter((m) => m.from !== m.to).length;
      say(
        `${changed ? `${changed} hole${changed > 1 ? 's' : ''} renumbered` : 'The numbers already matched'}${scorecard ? ` from a ${res.card.length} hole scorecard` : ''}. ` +
          (res.missing.length || res.extra.length ? 'See Hole numbers for what to check, then press Save layout.' : 'Press Save layout to keep them.')
      );
    } catch (err) {
      fail(err);
    }
  }

  function startOrder() {
    setSelected(null);
    setOrder([]);
    say('Click each hole in playing order, starting with hole 1. Click a hole again to take it back out.');
  }

  // Clicked holes take 1, 2, 3 and so on. Holes not clicked follow on in their old order.
  function finishOrder() {
    const clicked = order || [];
    setOrder(null);
    if (!clicked.length) return say('');
    const rest = layout.holes.map((h) => h.n).filter((n) => !clicked.includes(n));
    const moves = [...clicked, ...rest].map((from, i) => ({ from, to: i + 1 }));
    applyMoves(moves);
    setNumbering(null);
    say(`${clicked.length} hole${clicked.length > 1 ? 's' : ''} numbered in the order you clicked${rest.length ? `, the other ${rest.length} follow on` : ''}. Press Save layout to keep it.`);
  }

  function removeHole(n) {
    if (!confirm(`Remove hole ${n} from this course?`)) return;
    changeHoles((hs) => hs.filter((h) => h.n !== n), [n]);
    setSelected(null);
  }

  function addHole() {
    const n = holes.length ? Math.max(...holes.map((h) => h.n)) + 1 : 1;
    changeHoles((hs) => [...hs, { n, par: 4, lengthM: null, line: [], green: null, tees: [], fairways: [], bunkers: [], autoLine: true }]);
    setSelected(n);
    startDraw('green', n);
  }

  function removeSurface(n, kind, idx) {
    const h = holes.find((x) => x.n === n);
    if (!h) return;
    if (kind === 'green') updateHole(n, { green: null }, true);
    else updateHole(n, { [`${kind}s`]: (h[`${kind}s`] || []).filter((_, i) => i !== idx) }, true);
  }

  function startDraw(kind, n = selected) {
    setDraw({ kind, hole: n, points: [] });
    say(DRAW_HINT[kind]);
  }

  function cancelDraw() {
    setDraw(null);
    say('');
  }

  function finishDraw() {
    const d = drawRef.current;
    if (!d) return;
    if (d.points.length < 3) return say('Click at least three points round the edge first.');
    const pts = d.points;
    setDraw(null);
    if (d.kind === 'outline') {
      setLayout((l) => ({ ...l, outline: pts }));
      setDirty(true);
      return say('Course outline drawn.');
    }
    const h = layout.holes.find((x) => x.n === d.hole);
    if (!h) return;
    if (d.kind === 'green') updateHole(h.n, { green: pts }, true);
    else updateHole(h.n, { [`${d.kind}s`]: [...(h[`${d.kind}s`] || []), pts] }, true);
    say(`${KIND_LABEL[d.kind]} drawn for hole ${h.n}. ${d.kind === 'green' && !h.tees.length ? 'Add its tees and fairway next.' : 'Press Analyse this hole when it is ready.'}`);
  }

  // ---------- Map pin for clubs without one ----------

  async function findPlace(e) {
    e.preventDefault();
    if (!place.trim()) return;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ie,gb&q=${encodeURIComponent(place)}`);
      const [hit] = await res.json();
      if (!hit) return fail(new Error('Place not found. Try the course or town name.'));
      map.current.setView([Number(hit.lat), Number(hit.lon)], 15);
      say('Move the map to the middle of the course, then save the pin.');
    } catch {
      fail(new Error('Place search failed. Pan the map by hand.'));
    }
  }

  async function savePin() {
    const c = map.current.getCenter();
    await api(`/leads/${leadId}`, { method: 'PATCH', body: { lat: c.lat, lon: c.lng } });
    setLead((l) => ({ ...l, lat: c.lat, lon: c.lng }));
    say('Map pin saved. Press Find holes.');
  }

  if (!lead) return state.error ? <p className="error">{state.error}</p> : <Loader label="Loading the club" />;

  const running = state.busy === 'run' || state.busy === 'align';
  const measured = summary?.holesMeasured || 0;
  const ready = holes.filter((h) => h.green || h.fairways.length || h.tees.length || h.bunkers?.length);
  const notMeasured = ready.filter((h) => !surfaces.some((s) => s.hole === h.n)).map((h) => h.n);
  const pickList = holes.filter((h) => picked.has(h.n)).map((h) => h.n);
  const someHoles = pickList.length > 0 && pickList.length < holes.length;
  const reportLink = courseId ? `/admin/course-report/${courseId}${someHoles ? `?holes=${holeRanges(pickList)}` : ''}` : '';
  const quickPick = (from, to) => setPicked(new Set(holes.filter((h) => h.n >= from && h.n <= to).map((h) => h.n)));

  return (
    <div className="analyse-page course-page">
      <div className="analyse-top">
        <div className="analyse-title">
          <h1>{lead.name}</h1>
          <span className="muted small">{lead.county ? `Co. ${lead.county} · ` : ''}Golf course, hole by hole</span>
        </div>
        <div className="top-controls">
          <input value={label} onChange={(e) => (setLabel(e.target.value), setDirty(true))} placeholder="Course name" aria-label="Course name" />
          {running ? (
            <button className="btn btn-small" onClick={() => (stopRef.current = true)}>Stop</button>
          ) : (
            someHoles ? (
              <button className="btn btn-gold" disabled={!!state.busy} onClick={() => analyse(pickList)}>
                Analyse {pickList.length} ticked hole{pickList.length > 1 ? 's' : ''}
              </button>
            ) : (
              <button
                className="btn btn-gold"
                disabled={!ready.length || !!state.busy}
                onClick={() => analyse(notMeasured.length && measured ? notMeasured : ready.map((h) => h.n))}
              >
                {measured && notMeasured.length ? `Analyse ${notMeasured.length} more hole${notMeasured.length > 1 ? 's' : ''}` : measured ? 'Analyse all again' : 'Analyse all holes'}
              </button>
            )
          )}
          {courseId && measured > 0 && (
            <Link className="btn btn-small" to={reportLink}>{someHoles ? `Report for ${pickList.length} hole${pickList.length > 1 ? 's' : ''}` : 'Course report'}</Link>
          )}
        </div>
        <span className="row-buttons">
          <Link to={`/admin/analysis/${leadId}`} className="btn btn-ghost btn-small" title="Measure a single green or area with the pitch selector">Single area</Link>
          <Link to={`/admin/club/${leadId}`} className="btn btn-ghost btn-small">Contacts and portal</Link>
          <Link to="/admin/analysis" className="btn btn-ghost btn-small">All clubs</Link>
        </span>
      </div>

      {progress && (
        <div className="course-progress">
          <div className="course-progress-bar"><span style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
          <span className="small">{progress.what ? `${progress.what} · ` : ''}Hole {progress.current} · {progress.done} of {progress.total} done</span>
        </div>
      )}

      <div className="analyse-grid course-grid">
        <div className="map-col">
          <div className={`map-wrap ${draw ? 'drawing' : ''}`}>
            <div ref={mapEl} className="map" />

            <div className="map-tools">
              {order ? (
                <>
                  <span className="tool-label">Numbering · {order.length} of {holes.length} clicked{order.length ? ` · next is ${order.length + 1}` : ''}</span>
                  <button className="tool active" onClick={finishOrder}>Finish</button>
                  <button className="tool" onClick={() => setOrder(order.slice(0, -1))} disabled={!order.length}>Undo</button>
                  <button className="tool" onClick={() => (setOrder(null), say(''))}>Cancel</button>
                </>
              ) : draw ? (
                <>
                  <span className="tool-label">Drawing {draw.kind === 'outline' ? 'course outline' : `hole ${draw.hole} ${KIND_LABEL[draw.kind].toLowerCase()}`} · {draw.points.length} points</span>
                  <button className="tool active" onClick={finishDraw} disabled={draw.points.length < 3}>Finish</button>
                  <button className="tool" onClick={() => setDraw({ ...draw, points: draw.points.slice(0, -1) })} disabled={!draw.points.length}>Undo</button>
                  <button className="tool" onClick={cancelDraw}>Cancel</button>
                </>
              ) : (
                <>
                  <button className="tool tool-auto" onClick={findCourse} disabled={!!state.busy} title="Read the course and its holes from OpenStreetMap">
                    {state.busy === 'find' ? 'Finding...' : 'Find holes'}
                  </button>
                  <button className="tool" onClick={addHole} disabled={!!state.busy}>+ Hole</button>
                  <button className="tool" onClick={() => startDraw('outline')} disabled={!!state.busy}>
                    <span className="tool-icon dashed" /> Outline
                  </button>
                  {holes.some((h) => h.green || h.bunkers?.length) && (
                    <button className="tool" onClick={() => bunkersFromPhoto()} disabled={!!state.busy} title="Find each hole's bunkers in the photo and redraw them from the sand">
                      Bunkers from photo
                    </button>
                  )}
                  {selected && <button className="tool" onClick={() => setSelected(null)}>Whole course</button>}
                </>
              )}
            </div>

            {surfaces.some((s) => s.overlay) && (
              <label className="map-toggle course-toggle">
                <input type="checkbox" checked={showOverlay} onChange={(e) => setShowOverlay(e.target.checked)} />
                Show analysis
              </label>
            )}

            {(state.msg || state.error) && <div className={`map-hint ${state.error ? 'is-error' : ''}`}>{state.error || state.msg}</div>}
            {state.busy === 'find' && <div className="map-busy">Reading the course from the map...</div>}
          </div>
          <SpotLegend />
        </div>

        <aside className="card analyse-panel course-panel">
          {!lead.lat && !holes.length && (
            <form onSubmit={findPlace} className="stack">
              <strong>No map pin for this course</strong>
              <input placeholder="Course or town name" value={place} onChange={(e) => setPlace(e.target.value)} />
              <div className="row-buttons">
                <button className="btn btn-small">Find place</button>
                <button type="button" className="btn btn-ghost btn-small" onClick={savePin}>Save pin here</button>
              </div>
            </form>
          )}

          {hole ? (
            <HolePanel
              hole={hole}
              holes={holes}
              summary={holeSummary(hole.n)}
              surfaces={surfaces.filter((s) => s.hole === hole.n)}
              busy={!!state.busy || !!draw}
              onBack={() => setSelected(null)}
              onGo={(n) => setSelected(n)}
              onPar={(par) => updateHole(hole.n, { par })}
              onRenumber={(to) => renumber(hole.n, to)}
              onDraw={(kind) => startDraw(kind, hole.n)}
              onRemoveSurface={(kind, idx) => removeSurface(hole.n, kind, idx)}
              onRemove={() => removeHole(hole.n)}
              onAnalyse={() => analyse([hole.n])}
            />
          ) : (
            <CoursePanel
              holes={holes}
              summary={summary}
              surfaces={surfaces}
              source={layout.source}
              onPick={setSelected}
              picked={picked}
              onTick={(n) => setPicked((p) => { const x = new Set(p); x.has(n) ? x.delete(n) : x.add(n); return x; })}
              onQuick={quickPick}
              onClearPick={() => setPicked(new Set())}
            />
          )}

          {!hole && holes.length > 1 && (
            <NumberingPanel
              key={courseId || 'new'}
              scorecard={layout.scorecard}
              numbering={numbering}
              open={numberingOpen}
              setOpen={setNumberingOpen}
              busy={!!state.busy || !!draw || !!order}
              onCard={numberHoles}
              onWalk={() => numberHoles(null)}
              onClick={startOrder}
            />
          )}

          <div className="course-actions">
            {dirty && (
              <button className="btn btn-small" onClick={saveLayout} disabled={!!state.busy || !holes.length}>Save layout</button>
            )}
            {courseId && (
              isSaved
                ? <span className="tag saved-tag">Saved</span>
                : <button className="btn btn-gold btn-small" onClick={() => keep(true)} disabled={!!state.busy || !measured}>Save course</button>
            )}
            {courseId && <button className="btn btn-ghost btn-small" onClick={removeCourse} disabled={!!state.busy}>Delete</button>}
          </div>

          {courses.length > 1 && (
            <div className="saved-list">
              <strong className="small">Course analyses for this club</strong>
              {courses.map((c) => (
                <button key={c.id} className={`saved-item ${c.id === courseId ? 'active' : ''}`} onClick={() => setParams({ course: String(c.id) })}>
                  <span className="saved-score">{c.score ?? '·'}</span>
                  <span>
                    {c.label || 'Course'}
                    <small>
                      {new Date(c.created_at).toLocaleDateString('en-IE')} · {c.holes_measured || 0} of {c.hole_count} holes
                      {c.saved && <span className="tr-chip green">Saved</span>}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------- Pieces ----------

export function SpotLegend() {
  return (
    <div className="spot-legend small">
      {SPOTS.map((s) => (
        <span key={s.key}><i style={{ background: s.colour }} />{s.label}</span>
      ))}
      <span className="muted">Each green, fairway and tee is judged against its own best turf.</span>
    </div>
  );
}

// Stacked bar of the four spot categories. values: object with healthyPct... or healthy_pct...
export function SpotBar({ values, showText = false, spots = SPOTS }) {
  if (!values) return null;
  const v = (s) => Number(values[s.short] ?? values[s.key] ?? 0);
  return (
    <div className="spot-bar-wrap">
      <div className="spot-bar">
        {spots.map((s) => <span key={s.key} style={{ width: `${v(s)}%`, background: s.colour }} title={`${s.label} ${v(s)}%`} />)}
      </div>
      {showText && (
        <div className="spot-text small">
          {spots.map((s) => <span key={s.key}><i style={{ background: s.colour }} />{Math.round(v(s))}% {s.label.toLowerCase()}</span>)}
        </div>
      )}
    </div>
  );
}

function ScoreChip({ label, part }) {
  return (
    <span className="score-chip" style={{ borderColor: part ? scoreColour(part.score) : undefined }} title={label}>
      <b>{label[0]}</b>
      {part ? part.score : '·'}
    </span>
  );
}

function CoursePanel({ holes, summary, surfaces, source, onPick, picked, onTick, onQuick, onClearPick }) {
  const tiles = [
    { label: 'Greens', part: summary?.greens },
    { label: 'Fairways', part: summary?.fairways },
    { label: 'Tees', part: summary?.tees },
    { label: 'Bunkers', part: summary?.bunkers }
  ];
  const measured = summary?.holesMeasured || 0;
  const maxN = holes.length ? Math.max(...holes.map((h) => h.n)) : 0;
  return (
    <>
      {measured > 0 ? (
        <div className="course-summary">
          <div className="result-head">
            <div className="score-big" style={{ color: scoreColour(summary.score) }}>{summary.score}</div>
            <div>
              <strong>Course turf health</strong>
              <div className="muted small">
                {BAND[bandOf(summary.score)].label} · {measured} of {holes.length} holes measured
                {summary.photoDate ? ` · photo ${new Date(summary.photoDate).toLocaleDateString('en-IE', { month: 'long', year: 'numeric' })}` : ''}
              </div>
            </div>
          </div>
          <div className="course-tiles">
            {tiles.map((t) => (
              <div key={t.label} className="course-tile" title={t.label === 'Bunkers' ? 'Share of the bunkers that is clean sand' : 'Turf health'}>
                <span className="course-tile-score" style={{ color: t.part ? scoreColour(t.part.score) : undefined }}>{t.part ? t.part.score : '·'}</span>
                <span className="small">{t.label}</span>
                {t.part && <small className="muted">{t.label === 'Bunkers' ? `${t.part.count} bunkers` : fmtM2(t.part.areaM2)}</small>}
              </div>
            ))}
          </div>
          {summary.worstHoles?.length > 0 && (
            <p className="small">
              <strong>Needs most work:</strong> {summary.worstHoles.map((n) => `hole ${n}`).join(', ')}
              {summary.worstGreens?.length ? `. Weakest greens: ${summary.worstGreens.join(', ')}` : ''}
              {summary.worstBunkers?.length ? `. Bunkers to look at: ${summary.worstBunkers.join(', ')}` : ''}.
            </p>
          )}
        </div>
      ) : (
        <div className="small">
          <strong>How it works</strong>
          <ol className="course-steps">
            <li>Find holes reads the course from OpenStreetMap: each hole's tees, fairway, green and bunkers.</li>
            <li>Click a hole to check it. Renumber it, set the par or redraw a green, tee, fairway or bunker.</li>
            <li>Tick holes to analyse just those, or analyse them all. About 5 seconds a hole.</li>
          </ol>
          {source === 'osm_greens' && <p className="muted">This course has no hole lines on the map, so holes were built from the greens. Check each one.</p>}
        </div>
      )}

      {holes.length > 0 && (
        <div className="hole-pick small">
          <span className="muted">Pick holes:</span>
          <button className="link-btn" onClick={onClearPick}>All</button>
          {maxN >= 9 && <button className="link-btn" onClick={() => onQuick(1, 9)}>1 to 9</button>}
          {maxN >= 18 && <button className="link-btn" onClick={() => onQuick(10, 18)}>10 to 18</button>}
          {maxN > 18 && <button className="link-btn" onClick={() => onQuick(1, 18)}>1 to 18</button>}
          {maxN > 18 && <button className="link-btn" onClick={() => onQuick(19, maxN)}>19 to {maxN}</button>}
          <span className="muted">{picked.size ? `${picked.size} ticked` : 'or tick any'}</span>
        </div>
      )}

      {holes.length > 0 && (
        <div className="hole-list">
          <div className="hole-list-head small muted"><span /><span>Hole</span><span>Green · Fairway · Tees · Bunkers</span><span>Score</span></div>
          {holes.map((h) => {
            const hs = summary?.holes?.find((x) => x.n === h.n);
            const has = surfaces.some((s) => s.hole === h.n);
            const nb = h.bunkers?.length || 0;
            return (
              <div key={h.n} className={`hole-row-wrap ${picked.has(h.n) ? 'is-ticked' : ''}`}>
                <input type="checkbox" checked={picked.has(h.n)} onChange={() => onTick(h.n)} aria-label={`Tick hole ${h.n}`} />
                <button className="hole-row" onClick={() => onPick(h.n)}>
                  <span className="hole-num" style={{ background: hs && has && Number.isFinite(hs.score) ? scoreColour(hs.score) : '#10181a' }}>{h.n}</span>
                  <span className="hole-meta">
                    Par {h.par}{h.lengthM ? ` · ${h.lengthM} m` : ''}
                    {!h.green && <em className="warn"> no green</em>}
                  </span>
                  <span className="hole-chips">
                    {has && hs ? (
                      <>
                        <ScoreChip label="Green" part={hs.green} />
                        <ScoreChip label="Fairway" part={hs.fairway} />
                        <ScoreChip label="Tees" part={hs.tee} />
                        <ScoreChip label="Bunkers" part={hs.bunker} />
                      </>
                    ) : (
                      <span className="muted small">{h.tees.length} tee{h.tees.length === 1 ? '' : 's'} · {h.fairways.length} fw · {nb} bunker{nb === 1 ? '' : 's'}</span>
                    )}
                  </span>
                  <span className="hole-score">{has && hs && Number.isFinite(hs.score) ? hs.score : ''}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

// Hole numbers: from the club's scorecard, by the walk, or by clicking the holes in order
function NumberingPanel({ scorecard, numbering, open, setOpen, busy, onCard, onWalk, onClick }) {
  const [lengths, setLengths] = useState(scorecard?.lengths || '');
  const [pars, setPars] = useState(scorecard?.pars || '');
  const [unit, setUnit] = useState(scorecard?.unit || 'yd');
  const counted = (lengths.match(/\d+/g) || []).map(Number).filter((v) => v >= 40 && v <= 800).length;
  return (
    <div className="numbering">
      <button className="numbering-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <strong className="small">Hole numbers</strong>
        <span className="small muted">{scorecard ? 'matched to the scorecard' : 'from the map'} {open ? '▴' : '▾'}</span>
      </button>
      {numbering && (numbering.missing.length > 0 || numbering.extra.length > 0) && (
        <div className="numbering-note small">
          {numbering.missing.length > 0 && (
            <p>
              <strong>Not drawn on the map:</strong>{' '}
              {numbering.missing.map((m) => `hole ${m.n}${m.lengthM ? ` (${m.lengthM} m${m.par ? `, par ${m.par}` : ''})` : ''}`).join(', ')}.
              Add {numbering.missing.length > 1 ? 'each' : 'it'} with + Hole and give it that number.
            </p>
          )}
          {numbering.extra.length > 0 && (
            <p>
              <strong>Not on the scorecard:</strong> hole{numbering.extra.length > 1 ? 's' : ''} {numbering.extra.join(', ')}. Often an old or practice hole: check it and remove it if so.
            </p>
          )}
        </div>
      )}
      {open && (
        <div className="numbering-body small">
          <p className="muted">
            Most clubs put their scorecard on their website. Copy one row of hole lengths (any tee) in hole order. Totals are left out by
            themselves. For 27 holes, paste the main 18 then the third nine.
          </p>
          <label>
            Hole lengths
            <textarea rows={3} value={lengths} onChange={(e) => setLengths(e.target.value)} placeholder="360 417 175 375 389 201 568 457 438 ..." />
          </label>
          <div className="numbering-row">
            <label className="grow">
              Pars (if you have them)
              <input value={pars} onChange={(e) => setPars(e.target.value)} placeholder="4 4 3 4 4 3 5 4 4 ..." />
            </label>
            <label>
              Unit
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="yd">Yards</option>
                <option value="m">Metres</option>
              </Select>
            </label>
          </div>
          <div className="row-buttons">
            <button className="btn btn-small btn-gold" disabled={busy || counted < 3} onClick={() => onCard({ lengths, pars, unit })}>
              Number from scorecard{counted >= 3 ? ` (${counted} holes)` : ''}
            </button>
          </div>
          <div className="row-buttons">
            <button className="btn btn-small" disabled={busy} onClick={onClick} title="Click each hole on the map in playing order">Number by clicking</button>
            <button className="btn btn-ghost btn-small" disabled={busy} onClick={onWalk} title="Order the holes by the walk from each green to the next tee">Order by the walk</button>
          </div>
        </div>
      )}
    </div>
  );
}

function HolePanel({ hole, holes, summary, surfaces, busy, onBack, onGo, onPar, onRenumber, onDraw, onRemoveSurface, onRemove, onAnalyse }) {
  const idx = holes.findIndex((h) => h.n === hole.n);
  const prev = holes[idx - 1];
  const next = holes[idx + 1];
  const [num, setNum] = useState(String(hole.n));
  useEffect(() => setNum(String(hole.n)), [hole.n]);
  const measured = surfaces.length > 0 && summary;
  const bunkers = hole.bunkers || [];

  // Each drawn surface with its result, in the order golfers think of a hole: tees, fairway, bunkers, green
  const rows = [
    ...hole.tees.map((p, i) => ({ kind: 'tee', idx: i, poly: p, name: hole.tees.length > 1 ? `Tee ${i + 1}` : 'Tee' })),
    ...hole.fairways.map((p, i) => ({ kind: 'fairway', idx: i, poly: p, name: hole.fairways.length > 1 ? `Fairway ${i + 1}` : 'Fairway' })),
    ...bunkers.map((p, i) => ({ kind: 'bunker', idx: i, poly: p, name: `Bunker ${i + 1}` })),
    ...(hole.green ? [{ kind: 'green', idx: 0, poly: hole.green, name: 'Green' }] : [])
  ].map((r) => ({ ...r, result: surfaces.find((s) => s.kind === r.kind && s.idx === r.idx) }));

  return (
    <div className="hole-panel">
      <div className="hole-nav">
        <button className="link-btn small" onClick={onBack}>All holes</button>
        <span className="row-buttons">
          <button className="btn btn-ghost btn-small" disabled={!prev} onClick={() => onGo(prev.n)}>‹ {prev ? prev.n : ''}</button>
          <button className="btn btn-ghost btn-small" disabled={!next} onClick={() => onGo(next.n)}>{next ? next.n : ''} ›</button>
        </span>
      </div>

      <div className="result-head">
        <div className="score-big" style={{ color: measured && Number.isFinite(summary.score) ? scoreColour(summary.score) : undefined }}>{measured && Number.isFinite(summary.score) ? summary.score : hole.n}</div>
        <div>
          <strong>Hole {hole.n}{measured ? ' turf health' : ''}</strong>
          <div className="muted small">
            Par {hole.par}{hole.lengthM ? ` · about ${hole.lengthM} m` : ''}{measured && Number.isFinite(summary.score) ? ` · ${BAND[bandOf(summary.score)].label}` : ''}
            {measured && summary.bunker ? ` · bunkers ${summary.bunker.score}% clean sand` : ''}
          </div>
        </div>
      </div>

      <div className="hole-edit small">
        <label>
          Number
          <input type="number" min="1" max="99" value={num} onChange={(e) => setNum(e.target.value)} onBlur={() => onRenumber(num)} onKeyDown={(e) => e.key === 'Enter' && onRenumber(num)} />
        </label>
        <label>
          Par
          <Select value={hole.par} onChange={(e) => onPar(Number(e.target.value))}>
            {[3, 4, 5, 6].map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </label>
      </div>

      <div className="surface-list">
        {rows.map((r) => (
          <div key={`${r.kind}${r.idx}`} className="surface-row">
            <div className="surface-head">
              <span className="surface-swatch" style={{ borderColor: KIND_STYLE[r.kind].color }} />
              <strong>{r.name}</strong>
              <span className="muted small">{fmtM2(areaM2(r.poly))}</span>
              <span className="spacer" />
              {r.result && Number.isFinite(r.result.score) && <b style={{ color: scoreColour(r.result.score) }}>{r.result.score}</b>}
              <button className="link-btn small" onClick={() => onRemoveSurface(r.kind, r.idx)} disabled={busy}>Remove</button>
            </div>
            {r.result?.error && <span className="error small">{r.result.error}</span>}
            {r.result && !r.result.error && <SpotBar values={r.result} showText spots={r.kind === 'bunker' ? BUNKER_SPOTS : SPOTS} />}
          </div>
        ))}
        {!rows.length && <p className="muted small">Nothing drawn for this hole yet.</p>}
      </div>

      <div className="row-buttons">
        <button className="btn btn-ghost btn-small" onClick={() => onDraw('green')} disabled={busy}>{hole.green ? 'Redraw green' : '+ Green'}</button>
        <button className="btn btn-ghost btn-small" onClick={() => onDraw('fairway')} disabled={busy || hole.fairways.length >= 4}>+ Fairway</button>
        <button className="btn btn-ghost btn-small" onClick={() => onDraw('tee')} disabled={busy || hole.tees.length >= 6}>+ Tee</button>
        <button className="btn btn-ghost btn-small" onClick={() => onDraw('bunker')} disabled={busy || bunkers.length >= 20}>+ Bunker</button>
      </div>

      {measured && (
        <div className="hole-advice small">
          {[...KIND_ORDER, 'bunker'].filter((k) => summary.advice?.[k]?.length).map((k) => (
            <p key={k}><strong>{KIND_LABEL[k]}:</strong> {summary.advice[k].join(' ')}</p>
          ))}
        </div>
      )}

      <div className="row-buttons">
        <button className="btn btn-gold btn-small" onClick={onAnalyse} disabled={busy || !rows.length}>{measured ? 'Analyse again' : 'Analyse this hole'}</button>
        <button className="btn btn-ghost btn-small" onClick={onRemove} disabled={busy}>Remove hole</button>
      </div>
    </div>
  );
}
