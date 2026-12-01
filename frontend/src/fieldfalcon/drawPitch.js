// oramara/frontend/src/fieldfalcon/drawPitch.js
// Drawing a pitch outline on a Leaflet map: tap the four corners, drag any corner to fix it, undo or start again.
// Used on the home page map and on the add your pitch page, and the drawn outline is kept in the browser
// between them so a visitor who draws before signing up does not have to draw it again.
import L from '../lib/leaflet.js';

export const DRAFT_KEY = 'ff_pitch_draft';
const MIN_M2 = 150; // a small golf green
const MAX_M2 = 30000; // a big pitch with its run off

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

// The outline saved in this browser, if any
export function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || !Array.isArray(d.corners) || d.corners.length !== 4) return null;
    const ok = d.corners.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    return ok ? d : null;
  } catch {
    return null;
  }
}

export function saveDraft(corners, place = '') {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ corners, place: String(place).slice(0, 120), at: Date.now() }));
  } catch {}
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

// Put the corners in order around the pitch, so a tapped zig zag still makes a clean box
function ordered(points) {
  if (points.length < 3) return points;
  const c = [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
  return [...points].sort((a, b) => Math.atan2(a[0] - c[0], a[1] - c[1]) - Math.atan2(b[0] - c[0], b[1] - c[1]));
}

// Attach the drawing tool to a map. onChange gets the corners (lat, lon) every time they change.
export function attachDrawer(map, onChange) {
  let corners = [];
  let active = true;
  const layer = L.layerGroup().addTo(map);
  const icon = L.divIcon({ className: 'ff-corner', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });

  function draw() {
    layer.clearLayers();
    if (corners.length >= 2) {
      const shape = corners.length === 4 ? L.polygon : L.polyline;
      shape(corners, { color: '#7fd85a', weight: 3, fillColor: '#7fd85a', fillOpacity: 0.15, dashArray: corners.length === 4 ? null : '6 6' }).addTo(layer);
    }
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
    if (!active || corners.length >= 4) return;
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
      corners = points.slice(0, 4).map((p) => [p[0], p[1]]);
      draw();
      onChange([...corners]);
    },
    enable(on) {
      active = on;
    },
    remove() {
      map.off('click', onClick);
      layer.remove();
    }
  };
}
