// oramara/backend/src/services/groundLayout.js
// A club's ground as drawn in the FieldFalcon app: the main pitch, goalmouths worked out from it, areas to leave out,
// the whole grounds and any other pitches. Everything a club sends is checked here before it is stored or measured:
// four corners each, in Ireland or the UK, close to the main pitch and a sensible size.
import { badRequest } from '../routes/wrap.js';
import { areaM2 } from './imagery.js';

const MAX_LEAVE_OUT = 4;
const MAX_EXTRAS = 4;

const round7 = (n) => Math.round(n * 1e7) / 1e7;
const centreOf = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

// Four corners near a point and within a size range, or a plain words error
function cleanBox(corners, [lat, lon], { maxFromCentre, minM2, maxM2, what }) {
  if (!Array.isArray(corners) || corners.length !== 4) throw badRequest(`Tap the four corners of ${what}`);
  const pts = corners.map((p) => [Number(p?.[0]), Number(p?.[1])]);
  const k = Math.cos((lat * Math.PI) / 180);
  for (const [a, b] of pts) {
    if (!(a > 49.8 && a < 60.9 && b > -10.8 && b < 1.8)) throw badRequest('Please mark a pitch in Ireland or the UK');
    if (Math.hypot((a - lat) * 111320, (b - lon) * 111320 * k) > maxFromCentre) throw badRequest(`${cap(what)} is too far from your pitch.`);
  }
  const m2 = areaM2(pts);
  if (m2 < minM2) throw badRequest(`${cap(what)} is too small.`);
  if (m2 > maxM2) throw badRequest(`${cap(what)} is too big.`);
  return pts.map(([a, b]) => [round7(a), round7(b)]);
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The main pitch: near the pin and the size of one pitch or green
export function cleanOutline(corners, lat, lon) {
  if (!Array.isArray(corners) || corners.length !== 4) throw badRequest('Tap the four corners of your pitch');
  const pts = corners.map((p) => [Number(p?.[0]), Number(p?.[1])]);
  const k = Math.cos((lat * Math.PI) / 180);
  for (const [a, b] of pts) {
    if (!(a > 49.8 && a < 60.9 && b > -10.8 && b < 1.8)) throw badRequest('Please mark a pitch in Ireland or the UK');
    if (Math.hypot((a - lat) * 111320, (b - lon) * 111320 * k) > 400) throw badRequest('That outline is too big. Mark one pitch or green at a time.');
  }
  const m2 = areaM2(pts);
  if (m2 < 150) throw badRequest('That outline is too small. Tap the corners of the playing surface.');
  if (m2 > 30000) throw badRequest('That outline is too big. Mark one pitch or green at a time.');
  return pts.map(([a, b]) => [round7(a), round7(b)]);
}

// Everything else around a main pitch. Unfinished boxes (fewer than four corners) are dropped quietly,
// so a club can save while still drawing.
export function cleanLayout(input, main) {
  const centre = centreOf(main);
  const done = (c) => Array.isArray(c) && c.length === 4;
  const src = input && typeof input === 'object' ? input : {};

  const leaveOut = (Array.isArray(src.leaveOut) ? src.leaveOut : [])
    .filter((x) => done(x?.corners))
    .slice(0, MAX_LEAVE_OUT)
    .map((x, i) => ({
      id: cleanId(x.id, `l${i}`),
      corners: cleanBox(x.corners, centre, { maxFromCentre: 400, minM2: 4, maxM2: 8000, what: 'an area to leave out' })
    }));

  const grounds = done(src.grounds) ? cleanBox(src.grounds, centre, { maxFromCentre: 900, minM2: 1000, maxM2: 300000, what: 'the grounds' }) : [];

  const extras = (Array.isArray(src.extras) ? src.extras : [])
    .filter((x) => done(x?.corners))
    .slice(0, MAX_EXTRAS)
    .map((x, i) => ({
      id: cleanId(x.id, `p${i}`),
      label: String(x.label || `Pitch ${i + 2}`).replace(/[<>]/g, '').trim().slice(0, 40) || `Pitch ${i + 2}`,
      corners: cleanBox(x.corners, centre, { maxFromCentre: 1500, minM2: 150, maxM2: 30000, what: 'that pitch' })
    }));

  return { goals: src.goals !== false, leaveOut, grounds, extras };
}

const cleanId = (id, fallback) => (/^[\w-]{1,24}$/.test(String(id || '')) ? String(id) : fallback);

// Goalmouth size by sport, metres [across, into the pitch]: GAA large rectangle, soccer penalty area,
// rugby the busy area in front of the posts
const GOAL_SIZE = { gaa: [19, 14], soccer: [40.3, 16.5], rugby: [30, 15] };
const COMPASS = ['North', 'North east', 'East', 'South east', 'South', 'South west', 'West', 'North west'];

export const hasGoalmouths = (type) => Boolean(GOAL_SIZE[type]);

// Boxes over both goalmouths, worked out from the pitch box's shape so they follow a turned pitch.
// The same sums as the admin map, so a club's app and the admin draw them in the same place.
export function goalmouthBoxes(pts, type) {
  const size = GOAL_SIZE[type];
  if (!size || !Array.isArray(pts) || pts.length !== 4) return [];
  const lat0 = pts[0][0];
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xy = pts.map(([la, lo]) => [lo * 111320 * k, la * 111320]);
  const toGeo = ([x, y]) => [y / 111320, x / (111320 * k)];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const centre = xy.reduce((c, p) => [c[0] + p[0] / 4, c[1] + p[1] / 4], [0, 0]);
  const e01 = len(xy[0], xy[1]) + len(xy[2], xy[3]);
  const e12 = len(xy[1], xy[2]) + len(xy[3], xy[0]);
  if (!(e01 > 20 && e12 > 20) || xy.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) return [];
  const ends = e01 < e12 ? [[xy[0], xy[1]], [xy[2], xy[3]]] : [[xy[1], xy[2]], [xy[3], xy[0]]];
  return ends.map(([a, b]) => {
    const m = mid(a, b);
    const across = [(b[0] - a[0]) / len(a, b), (b[1] - a[1]) / len(a, b)];
    let into = [centre[0] - m[0], centre[1] - m[1]];
    const n = Math.hypot(into[0], into[1]) || 1;
    into = [into[0] / n, into[1] / n];
    const [w, d] = size;
    const corner = (s, t) => [m[0] + across[0] * s + into[0] * t, m[1] + across[1] * s + into[1] * t];
    const polygon = [corner(-w / 2, 0), corner(w / 2, 0), corner(w / 2, d), corner(-w / 2, d)].map(toGeo);
    const bearing = (Math.atan2(m[0] - centre[0], m[1] - centre[1]) * 180) / Math.PI;
    const label = `${COMPASS[Math.round(((bearing + 360) % 360) / 45) % 8]} end`;
    return { label, polygon };
  });
}

// What goes into the free map from a layout: goalmouths, areas to leave out and the grounds.
// Other pitches are stored but only measured on Pro.
export function analysisInputs(layout, main, type) {
  if (!layout) return { goalmouths: [], exclude: [], grounds: [] };
  return {
    goalmouths: layout.goals && hasGoalmouths(type) ? goalmouthBoxes(main, type) : [],
    exclude: (layout.leaveOut || []).map((x) => x.corners),
    grounds: layout.grounds || []
  };
}
