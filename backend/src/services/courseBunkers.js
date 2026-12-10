// oramara/backend/src/services/courseBunkers.js
// Finds each hole's bunkers in the aerial photo and redraws them from the sand itself.
//
// Bunkers on OpenStreetMap are often traced from an older or different photo: smaller than the real sand, a few
// metres off, or since moved. Bunker sand is the whitest ground on a course (all three colours high, where pale
// rough is low in blue and grass is low in red), so it can be picked out of the free Esri photo directly.
// Two places are searched: round the green (where most bunkers are), and round each bunker on the map. A sand patch
// is kept when it is bunker sized and bunker shaped, which leaves out paths, beach and white cars.
// Tested at Connemara: the greens and tees on the map sit on the photo already (no shift agreed between holes),
// so only bunkers are redrawn. A map bunker that already sits on the sand is left as drawn (Galway Bay).

import sharp from 'sharp';
import { captureArea, latLonToPixel, pixelToLatLon } from './imagery.js';
import { polygonMask } from './turfAnalysis.js';

const GREEN_REACH_M = 25; // sand this close to the green's edge counts as a greenside bunker
const MAP_REACH_M = 6; // sand this close to a bunker on the map is that bunker
const CLUSTER_M = 60; // map bunkers this close share one photo
// Sand is judged against the ground round it: its weakest colour well above the photo's usual ground.
// White links sand (Connemara) and darker tan inland sand (Athenry, Galway Bay) both stand out that way.
const SEED_ABOVE = 60; // a patch starts this far above the photo's median
const GROW_ABOVE = 40; // and spreads over neighbours this far above (shaded or wet edges)
const SEED_RANGE = [130, 175];
const CORE_DROP = 30; // a patch spreads over ground at most this much duller than the middle of its core
const GROW_RANGE = [115, 150];
const MIN_AREA_M2 = 3;
const MAX_AREA_M2 = 700;
const MAX_BUNKERS = 20;

const R = 111320;
const kLon = (lat) => Math.cos((lat * Math.PI) / 180);
const centre = (poly) => [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
const areaM2 = (poly) => {
  const k = kLon(poly[0][0]);
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][1] - poly[i][1]) * k * R * (poly[j][0] + poly[i][0]) * R;
  return Math.abs(a / 2);
};
const metres = (a, b) => Math.hypot((a[0] - b[0]) * R, (a[1] - b[1]) * R * kLon(a[0]));

function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = dx || dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const pxPolyDist = (p, poly) => (inside(p, poly) ? 0 : Math.min(...poly.map((a, i) => segDist(p, a, poly[(i + 1) % poly.length]))));

// A square frame round some points, padded by pad metres
function frameAround(points, pad) {
  const lats = points.map((p) => p[0]);
  const lons = points.map((p) => p[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const dLat = pad / R;
  const dLon = dLat / kLon(lat0);
  return [
    [Math.max(...lats) + dLat, Math.min(...lons) - dLon],
    [Math.max(...lats) + dLat, Math.max(...lons) + dLon],
    [Math.min(...lats) - dLat, Math.max(...lons) + dLon],
    [Math.min(...lats) - dLat, Math.min(...lons) - dLon]
  ];
}

// The photo for a frame, as close up as Esri has it. Esri answers "Map data not yet available" in flat grey
// where it has no photo that close, so step down a zoom then.
async function photo(frame) {
  for (const maxZoom of [20, 19, 18]) {
    let shot;
    try {
      shot = await captureArea(frame, [], { maxZoom });
    } catch (err) {
      if (maxZoom === 18) throw err;
      continue;
    }
    const { data, info } = await sharp(shot.image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width;
    const H = info.height;
    let grey = 0;
    for (let p = 0; p < data.length; p += 3) {
      const hi = Math.max(data[p], data[p + 1], data[p + 2]);
      if (hi - Math.min(data[p], data[p + 1], data[p + 2]) < 8 && hi > 150) grey++;
    }
    if (grey / (W * H) < 0.5) return { shot, data, W, H, mpp: shot.metresPerPixel };
  }
  throw new Error('no photo detail here');
}

// Erode and dilate a mask by r pixels, only looking inside a box (one sand patch)
function shrink(mask, W, H, r, x0, x1, y0, y1) {
  const out = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!mask[y * W + x]) continue;
      let ok = true;
      for (let dy = -r; dy <= r && ok; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H || !mask[yy * W + xx]) {
            ok = false;
            break;
          }
        }
      }
      if (ok) out[y * W + x] = 1;
    }
  }
  return out;
}
function grow(mask, W, H, r, x0, x1, y0, y1) {
  const out = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!mask[y * W + x]) continue;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H) out[yy * W + xx] = 1;
        }
      }
    }
  }
  return out;
}

// Moore neighbour trace round one patch, in pixel centres
function traceOutline(comp, W, H, start) {
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && comp[y * W + x];
  let x = start % W;
  let y = Math.floor(start / W);
  const sx = x;
  const sy = y;
  let d = 6;
  const out = [[x + 0.5, y + 0.5]];
  for (let steps = 0; steps < 20000; steps++) {
    let found = false;
    for (let t = 0; t < 8; t++) {
      const nd = (d + 6 + t) % 8;
      const nx = x + dirs[nd][0];
      const ny = y + dirs[nd][1];
      if (on(nx, ny)) {
        x = nx;
        y = ny;
        d = nd;
        found = true;
        break;
      }
    }
    if (!found || (x === sx && y === sy)) break;
    out.push([x + 0.5, y + 0.5]);
  }
  return out;
}

function simplify(points, tol) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1;
    let bd = tol;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(points[i], points[a], points[b]);
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// The weakest colour of each pixel, and the sand thresholds for this photo
function sandLevels(pic) {
  const { data, W, H } = pic;
  const weakest = new Uint8Array(W * H);
  const hist = new Uint32Array(256);
  for (let i = 0, p = 0; i < W * H; i++, p += 3) hist[(weakest[i] = Math.min(data[p], data[p + 1], data[p + 2]))]++;
  let med = 0;
  for (let v = 0, seen = 0; v < 256; v++) {
    seen += hist[v];
    if (seen >= (W * H) / 2) {
      med = v;
      break;
    }
  }
  const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
  return { weakest, seed: clamp(med + SEED_ABOVE, SEED_RANGE), grow: clamp(med + GROW_ABOVE, GROW_RANGE) };
}

// Every bunker shaped patch of sand in a photo: [{ outline: [[lat, lon]], px: [[x, y]], centrePx, areaM2 }]
function sandPatches(pic, weakest, SEED, GROW) {
  const { W, H, mpp, shot } = pic;
  const label = new Int32Array(W * H);
  const seen = new Uint8Array(W * H);
  const patches = [];
  let id = 0;
  const minPx = MIN_AREA_M2 / (mpp * mpp);
  const maxPx = MAX_AREA_M2 / (mpp * mpp);
  for (let k = 0; k < W * H; k++) {
    if (weakest[k] < SEED || label[k] || seen[k]) continue;
    // The bright core first, then the patch spreads only over ground close to the core's own sand colour,
    // so white links sand does not run out into pale rough and tan inland sand still fills its bunker
    const core = [k];
    seen[k] = 1;
    for (let q = 0; q < core.length; q++) {
      const c = core[q];
      const x = c % W;
      const y = Math.floor(c / W);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (!seen[n] && weakest[n] >= SEED) {
          seen[n] = 1;
          core.push(n);
        }
      }
    }
    const coreVals = core.map((c) => weakest[c]).sort((a, b) => a - b);
    const floor = Math.max(GROW, coreVals[Math.floor(coreVals.length / 2)] - CORE_DROP);
    const start = core.reduce((a, c) => (weakest[c] > weakest[a] ? c : a), core[0]);
    if (label[start]) continue;
    id++;
    const queue = [start];
    label[start] = id;
    let x0 = W;
    let x1 = 0;
    let y0 = H;
    let y1 = 0;
    let edge = false;
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      const x = c % W;
      const y = Math.floor(c / W);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (!label[n] && weakest[n] >= floor) {
          label[n] = id;
          seen[n] = 1;
          queue.push(n);
        }
      }
    }
    const size = queue.length;
    if (edge || size < minPx || size > maxPx) continue;
    // Bunker shaped: fills a fair share of its box and is not a long thin strip (paths, kerbs)
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const fill = size / (bw * bh);
    const long = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
    if (fill < 0.35 || long > 4) continue;
    // Smooth the edge: thin tails into pale rough are cut off (an opening, about half a metre)
    let comp = new Uint8Array(W * H);
    for (const c of queue) comp[c] = 1;
    const r = Math.max(1, Math.round(0.5 / mpp));
    comp = grow(shrink(comp, W, H, r, x0, x1, y0, y1), W, H, r, x0, x1, y0, y1);
    let first = -1;
    for (let yy = y0; yy <= y1 && first < 0; yy++) for (let xx = x0; xx <= x1; xx++) if (comp[yy * W + xx]) { first = yy * W + xx; break; }
    if (first < 0) continue;
    const ring = simplify(traceOutline(comp, W, H, first), Math.max(0.6, 0.25 / mpp));
    if (ring.length < 4) continue;
    patches.push({
      px: ring,
      centrePx: [(x0 + x1) / 2, (y0 + y1) / 2],
      areaM2: Math.round(size * mpp * mpp),
      outline: ring.map(([x, y]) => pixelToLatLon(shot, x, y)).map(([la, lo]) => [Math.round(la * 1e7) / 1e7, Math.round(lo * 1e7) / 1e7])
    });
  }
  return patches;
}

// How much of a map bunker is sand in this photo, 0 to 1
function sandShare(pic, weakest, grow, poly) {
  const mask = polygonMask(poly.map(([la, lo]) => latLonToPixel(pic.shot, la, lo)), pic.W, pic.H);
  let n = 0;
  let sand = 0;
  for (let k = 0; k < mask.length; k++) {
    if (!mask[k]) continue;
    n++;
    if (weakest[k] >= grow) sand++;
  }
  return n ? sand / n : 0;
}

// hole: { green, bunkers }. Returns { bunkers: the new list, redrawn, added, kept, before }
//   A map bunker that already sits on sand is kept as drawn. One that misses the sand is redrawn from the nearest
//   sand patch. Clear white sand round the green with no bunker on the map is added. The rest stay as drawn.
export async function findHoleBunkers(hole) {
  const mapBunkers = (hole.bunkers || []).filter((b) => b.length >= 3).slice(0, MAX_BUNKERS);
  const final = mapBunkers.slice(); // replaced in place when redrawn
  const done = new Set();
  let redrawn = 0;
  const taken = []; // centres of patches already used
  const extra = [];

  // One photo: settle the map bunkers it covers, and look for new greenside sand
  const settle = (pic, which, greenPx) => {
    const { weakest, seed, grow } = sandLevels(pic);
    const loose = sandPatches(pic, weakest, seed, grow);
    for (const i of which) {
      if (done.has(i)) continue;
      done.add(i);
      const px = mapBunkers[i].map(([la, lo]) => latLonToPixel(pic.shot, la, lo));
      const best = loose
        .map((p) => ({ p, d: Math.min(pxPolyDist(p.centrePx, px), ...px.map((q) => pxPolyDist(q, p.px))) * pic.mpp }))
        .filter((x) => x.d <= MAP_REACH_M && !taken.some((t) => metres(t, centre(x.p.outline)) < 1.5))
        .sort((a, b) => a.d - b.d)[0];
      if (!best) continue; // no clear sand near it: grass bunker, shade, or an unclear photo
      const mapArea = areaM2(mapBunkers[i]);
      if (best.p.areaM2 < mapArea * 0.6) continue; // the photo shows less sand than is drawn: trust the map
      if (sandShare(pic, weakest, grow, mapBunkers[i]) >= 0.75 && best.p.areaM2 <= mapArea * 1.5) continue; // already right
      final[i] = best.p.outline;
      taken.push(centre(best.p.outline));
      redrawn++;
    }
    if (!greenPx) return;
    // New bunkers: only clear white sand, so pale paths and worn ground are not taken for bunkers
    const strict = sandPatches(pic, weakest, SEED_RANGE[1], GROW_RANGE[1]);
    for (const p of strict) {
      if (pxPolyDist(p.centrePx, greenPx) * pic.mpp > GREEN_REACH_M) continue;
      const c = centre(p.outline);
      if (taken.some((t) => metres(t, c) < 3)) continue;
      if (final.some((b) => metres(centre(b), c) < MAP_REACH_M)) continue;
      extra.push(p.outline);
      taken.push(c);
    }
  };

  const inFrame = (frame, poly) => {
    const lats = frame.map((p) => p[0]);
    const lons = frame.map((p) => p[1]);
    return poly.every(([la, lo]) => la < Math.max(...lats) && la > Math.min(...lats) && lo < Math.max(...lons) && lo > Math.min(...lons));
  };

  if (hole.green?.length >= 3) {
    try {
      const frame = frameAround(hole.green, GREEN_REACH_M + 10);
      const pic = await photo(frame);
      const greenPx = hole.green.map(([la, lo]) => latLonToPixel(pic.shot, la, lo));
      settle(pic, mapBunkers.map((b, i) => i).filter((i) => inFrame(frame, mapBunkers[i])), greenPx);
    } catch (err) {
      console.error('Green photo skipped:', err.message);
    }
  }

  const rest = mapBunkers.map((b, i) => i).filter((i) => !done.has(i));
  const groups = [];
  for (const i of rest) {
    const c = centre(mapBunkers[i]);
    const g = groups.find((x) => x.some((j) => metres(centre(mapBunkers[j]), c) < CLUSTER_M));
    if (g) g.push(i);
    else groups.push([i]);
  }
  for (const g of groups) {
    try {
      const pic = await photo(frameAround(g.flatMap((i) => mapBunkers[i]), MAP_REACH_M + 8));
      settle(pic, g, null);
    } catch (err) {
      console.error('Bunker photo skipped:', err.message);
    }
  }

  const bunkers = [...final, ...extra].slice(0, MAX_BUNKERS);
  return { bunkers, redrawn, added: Math.min(extra.length, MAX_BUNKERS - final.length), kept: mapBunkers.length - redrawn, before: mapBunkers.length };
}
