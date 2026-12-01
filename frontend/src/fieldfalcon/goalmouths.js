// oramara/frontend/src/fieldfalcon/goalmouths.js
// Boxes over both goalmouths, worked out from the main pitch's four corners so they follow a turned pitch.
// The same sums as the admin map and the server, so the app shows exactly what gets measured.

// Goalmouth size by sport, metres [across, into the pitch]: GAA large rectangle, soccer penalty area,
// rugby the busy area in front of the posts
export const GOAL_SIZE = { gaa: [19, 14], soccer: [40.3, 16.5], rugby: [30, 15] };
const COMPASS = ['North', 'North east', 'East', 'South east', 'South', 'South west', 'West', 'North west'];

// Boxes over both goalmouths, worked out from the pitch box's shape so they follow a turned pitch
export function goalmouthBoxes(pts, type) {
  const size = GOAL_SIZE[type];
  if (!size || pts.length !== 4) return [];
  const lat0 = pts[0][0];
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xy = pts.map(([la, lo]) => [lo * 111320 * k, la * 111320]);
  const toGeo = ([x, y]) => [y / 111320, x / (111320 * k)];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const centre = xy.reduce((c, p) => [c[0] + p[0] / 4, c[1] + p[1] / 4], [0, 0]);
  // the two short edges are the ends
  const e01 = len(xy[0], xy[1]) + len(xy[2], xy[3]);
  const e12 = len(xy[1], xy[2]) + len(xy[3], xy[0]);
  // Skip while the box is still tiny (the first moment of a drag) or not a real shape yet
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
    const poly = [corner(-w / 2, 0), corner(w / 2, 0), corner(w / 2, d), corner(-w / 2, d)].map(toGeo);
    // name the end by its compass direction from the middle of the pitch
    const bearing = (Math.atan2(m[0] - centre[0], m[1] - centre[1]) * 180) / Math.PI;
    const label = `${COMPASS[Math.round(((bearing + 360) % 360) / 45) % 8]} end`;
    return { label, polygon: poly };
  });
}
