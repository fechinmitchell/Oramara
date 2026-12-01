// oramara/frontend/src/fieldfalcon/drawPitch.js
// Drawing boxes on a Leaflet map: tap the four corners, drag any corner to fix it, undo or start again.
// Used on the home page map and in the app, where one map can hold several boxes (the main pitch, areas to
// leave out, the whole grounds, other pitches), each with its own colour. The drawing is kept in the browser,
// so a visitor who draws before signing up never has to draw it again.
import L from '../lib/leaflet.js';

export const DRAFT_KEY = 'ff_pitch_draft';
const MIN_M2 = 150; // a small golf green
const MAX_M2 = 30000; // a big pitch with its run off

// How each kind of box looks on the map
export const STYLES = {
  main: { color: '#7fd85a', fillOpacity: 0.15 },
  leave: { color: '#ff6b5a', fillOpacity: 0.25 },
  grounds: { color: '#e8c25a', fillOpacity: 0.04, dashArray: '8 6' },
  extra: { color: '#7cc4ff', fillOpacity: 0.12 }
};

// Area in square metres of a lat, lon outline
export function outlineArea(points) {
  if (points.length < 3) return 0;
  const midLat = points.reduce((s, p) => s + p[0], 0) / points.length;
  const k = Math.cos((midLat * Math.PI) / 180);
  const pts = points.map(([lat, lon]) => [lon * 111320 * k, lat * 111320]);
  let sum = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) sum += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return Math.abs(sum / 2);
}

// What is wrong with an outline, in plain words, or nothing
export function outlineProblem(points) {
  if (points.length < 4) return `Tap ${4 - points.length} more corner${points.length === 3 ? '' : 's'}`;
  const a = outlineArea(points);
  if (a < MIN_M2) return 'That outline is too small. Tap the corners of the playing surface.';
  if (a > MAX_M2) return 'That outline is too big. Mark one pitch or green at a time.';
  return '';
}

const goodCorners = (c) => Array.isArray(c) && c.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));

// The drawing saved in this browser, if any: { corners, place, layout }
export function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || !Array.isArray(d.corners) || d.corners.length !== 4 || !goodCorners(d.corners)) return null;
    return { ...d, layout: cleanDraftLayout(d.layout) };
  } catch {
    return null;
  }
}

export function saveDraft(corners, place = '', layout = null) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ corners, place: String(place).slice(0, 120), layout, at: Date.now() }));
  } catch {}
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

export const emptyLayout = () => ({ goals: true, leaveOut: [], grounds: [], extras: [] });

function cleanDraftLayout(l) {
  const out = emptyLayout();
  if (!l || typeof l !== 'object') return out;
  out.goals = l.goals !== false;
  out.leaveOut = (Array.isArray(l.leaveOut) ? l.leaveOut : []).filter((x) => x?.id && goodCorners(x.corners)).slice(0, 4);
  out.grounds = goodCorners(l.grounds) ? l.grounds.slice(0, 4) : [];
  out.extras = (Array.isArray(l.extras) ? l.extras : []).filter((x) => x?.id && goodCorners(x.corners)).slice(0, 4);
  return out;
}

// Put the corners in order around the box, so a tapped zig zag still makes a clean box
function ordered(points) {
  if (points.length < 3) return points;
  const c = [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
  return [...points].sort((a, b) => Math.atan2(a[0] - c[0], a[1] - c[1]) - Math.atan2(b[0] - c[0], b[1] - c[1]));
}

// Attach a drawing tool to a map. onChange gets the corners (lat, lon) every time they change.
// options.style: one of STYLES. options.label: a name shown on the finished box.
// Several tools can share a map: only the enabled one takes taps, and a locked one cannot be dragged.
export function attachDrawer(map, onChange, { style = STYLES.main, label = '' } = {}) {
  let corners = [];
  let active = true;
  let locked = false;
  let name = label;
  const layer = L.layerGroup().addTo(map);
  const icon = L.divIcon({
    className: 'ff-corner',
    html: `<span style="background:${style.color}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  });

  function draw() {
    layer.clearLayers();
    if (corners.length >= 2) {
      const shape = corners.length === 4 ? L.polygon : L.polyline;
      const poly = shape(corners, {
        color: style.color,
        weight: 3,
        fillColor: style.color,
        fillOpacity: style.fillOpacity,
        dashArray: corners.length === 4 ? style.dashArray || null : '6 6',
        interactive: Boolean(name && corners.length === 4)
      }).addTo(layer);
      if (name && corners.length === 4) poly.bindTooltip(name, { permanent: true, direction: 'center', className: 'ffw-tip' });
    }
    if (locked) return; // a finished, locked box shows no corner handles
    corners.forEach((p, i) => {
      const m = L.marker(p, { icon, draggable: true, keyboard: false }).addTo(layer);
      m.on('drag', (e) => {
        const ll = e.target.getLatLng();
        corners[i] = [ll.lat, ll.lng];
        const poly = layer.getLayers().find((l) => l instanceof L.Polyline);
        if (poly) poly.setLatLngs(corners);
      });
      m.on('dragend', () => {
        corners = corners.length === 4 ? ordered(corners) : corners;
        draw();
        onChange([...corners]);
      });
    });
  }

  function onClick(e) {
    if (!active || locked || corners.length >= 4) return;
    corners.push([e.latlng.lat, e.latlng.lng]);
    if (corners.length === 4) corners = ordered(corners);
    draw();
    onChange([...corners]);
  }
  map.on('click', onClick);

  return {
    undo() {
      corners.pop();
      draw();
      onChange([...corners]);
    },
    clear() {
      corners = [];
      draw();
      onChange([]);
    },
    set(points) {
      corners = (points || []).slice(0, 4).map((p) => [p[0], p[1]]);
      draw();
      onChange([...corners]);
    },
    enable(on) {
      active = on;
    },
    lock(on) {
      if (locked === on) return;
      locked = on;
      draw();
    },
    label(text) {
      if (name === text) return;
      name = text;
      draw();
    },
    remove() {
      map.off('click', onClick);
      layer.remove();
    }
  };
}
