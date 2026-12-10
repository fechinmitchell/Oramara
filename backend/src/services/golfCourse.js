// oramara/backend/src/services/golfCourse.js
// Finds a golf course on OpenStreetMap and builds its holes: the tees, fairway and green of each one.
//
// Data comes from the main OpenStreetMap API (map call for a box around the course), which answers steadily
// where the shared Overpass servers are often busy. Free, no key. Please keep it to one lookup per course.
//
// Golf on OpenStreetMap: golf=hole is a line from the tee to the green, often with ref (the hole number) and par.
// golf=tee, golf=fairway and golf=green are areas, golf=bunker and water hazards too. Many Irish courses have the
// hole lines but no numbers. Numbers on the map are kept; the rest are put in playing order by the walk from each
// green to the next tee, each nine starting and ending near the clubhouse (holeOrder.js). Pasting the club's
// scorecard on the course page then matches each hole by its length and par, which settles the rest.
// Courses with no hole lines are built from their greens instead, and the admin fixes the rest by hand.

import { trackUsage } from '../usage.js';
import { orderHoles } from './holeOrder.js';

const OSM_API = 'https://api.openstreetmap.org/api/0.6';
const FIRST_LOOK_M = 700; // half width of the first box around the club pin
const MAX_DEG2 = 0.2; // the OSM API refuses boxes bigger than 0.25 square degrees
const MAX_POINTS = 240; // longest outline kept for one surface

// ---------- Small geometry helpers, in metres around a reference point ----------

function frame(lat0, lon0) {
  const k = Math.cos((lat0 * Math.PI) / 180);
  return {
    xy: ([lat, lon]) => [(lon - lon0) * 111320 * k, (lat - lat0) * 111320],
    geo: ([x, y]) => [lat0 + y / 111320, lon0 + x / (111320 * k)]
  };
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

function inside(p, poly) {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inn = !inn;
  }
  return inn;
}

// Distance from a point to an area: 0 inside it
function pointPolyDist(p, poly) {
  if (inside(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) best = Math.min(best, segDist(p, poly[j], poly[i]));
  return best;
}

// Points every few metres along a line, so a narrow fairway crossed between two line points is still found
function densify(line, step = 5) {
  const out = [];
  for (let i = 0; i < line.length - 1; i++) {
    const n = Math.max(1, Math.ceil(dist(line[i], line[i + 1]) / step));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push([line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]);
    }
  }
  out.push(line[line.length - 1]);
  return out;
}

function lineLength(line) {
  let s = 0;
  for (let i = 1; i < line.length; i++) s += dist(line[i - 1], line[i]);
  return s;
}

function areaOf(poly) {
  let sum = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) sum += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(sum / 2);
}

const centreOf = (poly) => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];

// Douglas Peucker, so a finely mapped fairway stays a sensible size to store and draw
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let idx = -1;
    let far = tolerance;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(points[i], points[a], points[b]);
      if (d > far) {
        far = d;
        idx = i;
      }
    }
    if (idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function tidy(xyPoly, f) {
  let pts = xyPoly;
  for (let tol = 0.3; pts.length > MAX_POINTS && tol < 20; tol *= 2) pts = simplify(xyPoly, tol);
  return pts.map((p) => f.geo(p)).map(([la, lo]) => [Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6]);
}

// ---------- Reading OpenStreetMap ----------

async function osmGet(path) {
  trackUsage({ provider: 'openstreetmap', operation: 'osm_api', units: 1, unitName: 'requests' });
  const contact = process.env.OSM_CONTACT_EMAIL;
  const res = await fetch(`${OSM_API}${path}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': `OramaraCourseFinder/0.1 (+${process.env.PUBLIC_SITE_URL || 'https://oramara.vercel.app'}${contact ? `; ${contact}` : ''})`
    },
    signal: AbortSignal.timeout(45000)
  });
  if (res.status === 400) {
    const err = new Error('There is too much map detail around this course to read in one go. Draw the holes by hand.');
    err.status = 502;
    err.expose = true;
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`OpenStreetMap did not answer (${res.status}). Try again in a minute, or draw the holes by hand.`);
    err.status = 502;
    err.expose = true;
    throw err;
  }
  return res.json();
}

const bboxAround = (lat, lon, m) => {
  const dLat = m / 111320;
  const dLon = m / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
};

const mapCall = (b) => osmGet(`/map.json?bbox=${b.map((v) => v.toFixed(6)).join(',')}`);

// Collects nodes, ways and relations from several answers into one lookup
function store() {
  const nodes = new Map();
  const ways = new Map();
  const relations = new Map();
  return {
    nodes,
    ways,
    relations,
    add(json) {
      for (const e of json.elements || []) {
        if (e.type === 'node') nodes.set(e.id, e);
        else if (e.type === 'way') ways.set(e.id, e);
        else if (e.type === 'relation') relations.set(e.id, e);
      }
    },
    wayCoords(w) {
      const pts = (w.nodes || []).map((id) => nodes.get(id)).filter(Boolean).map((n) => [n.lat, n.lon]);
      return pts.length === (w.nodes || []).length ? pts : [];
    }
  };
}

// Joins the outer ways of a multipolygon into rings, biggest first (a road through a course splits it in two)
function relationRing(rel, db) {
  const parts = (rel.members || [])
    .filter((m) => m.type === 'way' && (m.role === 'outer' || m.role === ''))
    .map((m) => db.ways.get(m.ref))
    .filter(Boolean)
    .map((w) => ({ ids: [...w.nodes] }));
  const rings = [];
  while (parts.length) {
    let ring = parts.shift().ids;
    let grew = true;
    while (ring[0] !== ring[ring.length - 1] && grew) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i].ids;
        const end = ring[ring.length - 1];
        if (p[0] === end) ring = ring.concat(p.slice(1));
        else if (p[p.length - 1] === end) ring = ring.concat([...p].reverse().slice(1));
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    const coords = ring.map((id) => db.nodes.get(id)).filter(Boolean).map((n) => [n.lat, n.lon]);
    if (coords.length >= 4) rings.push(coords);
  }
  return rings.sort((a, b) => b.length - a.length);
}

function closedRing(coords) {
  const c = coords.slice();
  if (c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1]) c.pop();
  return c;
}

// All golf course outlines in what has been read so far
async function courseOutlines(db) {
  const found = [];
  for (const w of db.ways.values()) {
    if (w.tags?.leisure !== 'golf_course') continue;
    const c = closedRing(db.wayCoords(w));
    if (c.length >= 3) found.push({ id: `way/${w.id}`, name: w.tags.name || null, coords: c, rings: [c] });
  }
  for (const r of db.relations.values()) {
    if (r.tags?.leisure !== 'golf_course') continue;
    try {
      const full = await osmGet(`/relation/${r.id}/full.json`);
      db.add(full);
    } catch (err) {
      console.error('Golf course relation skipped:', err.message);
      continue;
    }
    const rings = relationRing(db.relations.get(r.id) || r, db).map(closedRing);
    if (rings.length) found.push({ id: `relation/${r.id}`, name: r.tags.name || null, coords: rings[0], rings });
  }
  return found;
}

// ---------- Building the holes ----------

const GREEN_REACH_M = 45; // the green sits at the end of the hole line, or this close to it
const TEE_REACH_M = 50; // tees sit at the start of the hole line, or this close to it
const FAIRWAY_REACH_M = 18; // a fairway the hole line runs through, or passes this close to
const BUNKER_REACH_M = 45; // a bunker belongs to the nearest hole within this distance

function parGuess(lengthM) {
  if (lengthM <= 230) return 3;
  if (lengthM <= 440) return 4;
  return 5;
}

// Gives each item to the nearest owner within reach. dists[i][o] is the distance from item i to owner o.
function assignNearest(dists, reach) {
  return dists.map((row) => {
    let o = -1;
    let d = reach;
    row.forEach((v, j) => {
      if (v <= d) {
        d = v;
        o = j;
      }
    });
    return o;
  });
}

// features: { lines, tees, fairways, greens } in metres. Returns holes in metres, not yet numbered.
function holesFromLines(lines, tees, fairways, greens) {
  const holes = lines.map((l) => {
    let line = l.line;
    // OSM draws hole lines from tee to green, but check: the green should be at the end
    const gEnd = Math.min(...greens.map((g) => pointPolyDist(line[line.length - 1], g.poly)), Infinity);
    const gStart = Math.min(...greens.map((g) => pointPolyDist(line[0], g.poly)), Infinity);
    if (gStart + 5 < gEnd) line = [...line].reverse();
    return { ...l, line, dense: densify(line), tees: [], fairways: [], green: null };
  });

  // Greens: the one at the end of each line
  const greenOwner = assignNearest(greens.map((g) => holes.map((h) => pointPolyDist(h.line[h.line.length - 1], g.poly))), GREEN_REACH_M);
  greens.forEach((g, i) => {
    const h = holes[greenOwner[i]];
    if (!h) return;
    const d = pointPolyDist(h.line[h.line.length - 1], g.poly);
    if (!h.green || d < h.greenD) {
      h.green = g.poly;
      h.greenD = d;
    }
  });

  // Tees: those at the start of each line
  const teeOwner = assignNearest(tees.map((t) => holes.map((h) => pointPolyDist(h.line[0], t.poly))), TEE_REACH_M);
  tees.forEach((t, i) => teeOwner[i] >= 0 && holes[teeOwner[i]].tees.push(t.poly));

  // Fairways: those the line runs through
  const fwDist = (f, h) => Math.min(...h.dense.map((p) => pointPolyDist(p, f.poly)));
  const fwOwner = assignNearest(fairways.map((f) => holes.map((h) => fwDist(f, h))), FAIRWAY_REACH_M);
  fairways.forEach((f, i) => fwOwner[i] >= 0 && holes[fwOwner[i]].fairways.push(f.poly));

  return holes;
}

// Numbers the holes: OSM numbers where they are given once each, the rest in playing order (see holeOrder.js)
function numberHoles(holes, clubhouse) {
  const items = holes.map((h) => ({ start: h.line[0], end: h.line[h.line.length - 1], len: lineLength(h.line), ref: h.ref || null, par: h.par || null }));
  const { numbers } = orderHoles(items, { clubhouse });
  return holes.map((h, i) => ({ ...h, n: numbers[i] }));
}

// The clubhouse, where each nine usually starts and ends: golf=clubhouse, or a building named club house
function findClubhouse(db, f, near) {
  const spots = [];
  const isClubhouse = (t) => t && (t.golf === 'clubhouse' || /club\s*house/i.test(t.name || '') || (t.building && /golf club|clubhouse/i.test(t.name || '')));
  for (const nd of db.nodes.values()) if (isClubhouse(nd.tags)) spots.push([f.xy([nd.lat, nd.lon])]);
  for (const w of db.ways.values()) {
    if (!isClubhouse(w.tags)) continue;
    const c = db.wayCoords(w);
    if (c.length) spots.push(c.map(f.xy));
  }
  const ok = spots.filter((poly) => near(poly));
  if (!ok.length) return null;
  const poly = ok.sort((a, b) => b.length - a.length)[0];
  return poly.length > 2 ? centreOf(closedRing(poly)) : poly[0];
}

// No hole lines on the map: one hole per green, with the fairway that leads to it and the tees behind that
function holesFromGreens(tees, fairways, greens) {
  const holes = greens.map((g) => ({ green: g.poly, tees: [], fairways: [], centre: centreOf(g.poly) }));
  const polyGap = (a, b) => Math.min(...a.map((p) => pointPolyDist(p, b)), ...b.map((p) => pointPolyDist(p, a)));
  const fwOwner = assignNearest(fairways.map((f) => holes.map((h) => polyGap(f.poly, h.green))), 35);
  fairways.forEach((f, i) => fwOwner[i] >= 0 && holes[fwOwner[i]].fairways.push(f.poly));
  // The far end of the fairway from the green is where the tees are
  holes.forEach((h) => {
    const pts = h.fairways.flat();
    h.start = pts.length ? pts.reduce((a, p) => (dist(p, h.centre) > dist(a, h.centre) ? p : a), pts[0]) : null;
  });
  const teeOwner = assignNearest(tees.map((t) => holes.map((h) => (h.start ? pointPolyDist(h.start, t.poly) : Infinity))), 90);
  tees.forEach((t, i) => teeOwner[i] >= 0 && holes[teeOwner[i]].tees.push(t.poly));
  holes.forEach((h) => {
    const teeCentre = h.tees.length ? centreOf(h.tees[0]) : h.start;
    h.line = teeCentre ? [teeCentre, h.centre] : [h.centre, h.centre];
  });
  return holes;
}

// Finds the course nearest the pin and builds its holes.
// Returns { name, outline, holes: [{ n, par, lengthM, line, tees, fairways, green, bunkers }], hazards, source, counts }
// hazards: bunkers, water, and greens or tees that belong to no hole, all left out of the measurement
export async function findCourse(lat, lon) {
  const db = store();
  db.add(await mapCall(bboxAround(lat, lon, FIRST_LOOK_M)));

  // The course: the outline that holds the pin, else the nearest one
  const f0 = frame(lat, lon);
  const outlines = (await courseOutlines(db)).map((c) => {
    const xy = c.coords.map(f0.xy);
    return { ...c, xy, d: pointPolyDist([0, 0], xy), area: areaOf(xy) };
  });
  const course = outlines.filter((c) => c.d < 1500).sort((a, b) => a.d - b.d || b.area - a.area)[0] || null;

  // Read the whole course when it reaches beyond the first box
  if (course) {
    const lats = course.rings.flat().map((p) => p[0]);
    const lons = course.rings.flat().map((p) => p[1]);
    const pad = 60 / 111320;
    const box = [Math.min(...lons) - pad * 1.7, Math.min(...lats) - pad, Math.max(...lons) + pad * 1.7, Math.max(...lats) + pad];
    const first = bboxAround(lat, lon, FIRST_LOOK_M);
    const covered = box[0] >= first[0] && box[1] >= first[1] && box[2] <= first[2] && box[3] <= first[3];
    if (!covered && (box[2] - box[0]) * (box[3] - box[1]) <= MAX_DEG2) db.add(await mapCall(box));
  }

  // Everything golf, in metres around the course (or the pin)
  const centre = course ? centreOf(course.coords) : [lat, lon];
  const f = frame(centre[0], centre[1]);
  const courseXY = course ? course.coords.map(f.xy) : null;
  const ringsXY = course ? course.rings.map((r) => r.map(f.xy)) : [];
  const gap = (poly) => Math.min(...ringsXY.map((r) => Math.min(...poly.map((p) => pointPolyDist(p, r)))));
  const near = (poly) => (courseXY ? gap(poly) < 30 : dist(centreOf(poly), f.xy([lat, lon])) < 1200);

  const lines = [];
  const tees = [];
  const fairways = [];
  const greens = [];
  const hazards = [];
  for (const w of db.ways.values()) {
    const t = w.tags || {};
    const isWater = /water_hazard|lateral_water_hazard/.test(t.golf || '') || t.natural === 'water';
    if (!t.golf && !isWater) continue;
    const coords = db.wayCoords(w);
    if (coords.length < 2) continue;
    const xy = coords.map(f.xy);
    if (!near(xy)) continue;
    if (t.golf === 'hole') {
      lines.push({ line: xy, ref: t.ref || null, par: Number.parseInt(t.par, 10) || null, name: t.name || null });
      continue;
    }
    const ring = closedRing(xy);
    if (ring.length < 3) continue;
    const item = { poly: ring, area: areaOf(ring) };
    if (t.golf === 'tee') tees.push(item);
    else if (t.golf === 'fairway') fairways.push(item);
    else if (t.golf === 'green' && item.area < 3000) greens.push(item); // putting greens, not a practice ground
    else if (t.golf === 'bunker' || isWater) hazards.push({ ...item, bunker: t.golf === 'bunker' });
  }

  // Hole lines first. When most holes have no line on the map, the greens left over make the rest of the holes.
  const lineHoles = lines.length ? holesFromLines(lines, tees, fairways, greens) : [];
  const usedByLines = new Set(lineHoles.flatMap((h) => [h.green, ...h.tees, ...h.fairways]));
  const spare = (list) => list.filter((x) => !usedByLines.has(x.poly));
  const greenHoles = lineHoles.length < greens.length * 0.75 ? holesFromGreens(spare(tees), spare(fairways), spare(greens)) : [];
  const nearish = (poly) => (courseXY ? gap(poly) < 250 : dist(centreOf(poly), f.xy([lat, lon])) < 1500);
  const clubhouse = findClubhouse(db, f, nearish);
  const built = numberHoles([...lineHoles, ...greenHoles], clubhouse);

  // Bunkers: each one goes to the nearest hole, measured to its green, fairways or line
  const holeGap = (p, h) =>
    Math.min(
      h.green ? pointPolyDist(p, h.green) : Infinity,
      ...h.fairways.map((f) => pointPolyDist(p, f)),
      ...(h.dense || densify(h.line)).map((q) => dist(p, q))
    );
  built.forEach((h) => (h.bunkers = []));
  for (const bk of hazards.filter((x) => x.bunker)) {
    const c = centreOf(bk.poly);
    let best = null;
    let bd = BUNKER_REACH_M;
    for (const h of built) {
      const d = holeGap(c, h);
      if (d < bd) {
        bd = d;
        best = h;
      }
    }
    if (best && best.bunkers.length < 20) best.bunkers.push(bk.poly);
  }
  // Practice greens and spare tees on no hole are left out of any fairway they sit in, like bunkers and water
  const hazardCount = hazards.length;
  const used = new Set(built.flatMap((h) => [h.green, ...h.tees]));
  for (const x of [...greens, ...tees]) if (!used.has(x.poly)) hazards.push(x);
  const holes = built
    .map((h) => {
      const lengthM = Math.round(lineLength(h.line));
      return {
        n: h.n,
        par: h.par || parGuess(lengthM),
        lengthM,
        name: h.name || null,
        line: h.line.map((p) => f.geo(p)).map(([la, lo]) => [Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6]),
        green: h.green ? tidy(h.green, f) : null,
        tees: h.tees.map((p) => tidy(p, f)),
        fairways: h.fairways.map((p) => tidy(p, f)),
        bunkers: h.bunkers.map((p) => tidy(p, f))
      };
    })
    .sort((a, b) => a.n - b.n);

  return {
    name: course?.name || null,
    outline: course ? tidy(courseXY, f) : null,
    clubhouse: clubhouse ? f.geo(clubhouse).map((v) => Math.round(v * 1e6) / 1e6) : null,
    holes,
    hazards: hazards.sort((a, b) => b.area - a.area).slice(0, 400).map((h) => tidy(h.poly, f)),
    source: greenHoles.length ? 'osm_greens' : lines.length ? 'osm_holes' : null,
    counts: { holeLines: lines.length, tees: tees.length, fairways: fairways.length, greens: greens.length, hazards: hazardCount }
  };
}
