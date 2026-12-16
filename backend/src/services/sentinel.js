// oramara/backend/src/services/sentinel.js
// Free monthly satellite readings from the EU Copernicus Sentinel 2 satellites, read straight from the public
// archive on AWS (Element84 Earth Search, no keys and no cost). Each 10 m square of the pitch gets, per month:
//   vigour (NDVI) from red and near infrared light,
//   a bare soil index (BSI) that picks up brown or bare looking ground,
//   a moisture index (NDMI) from near and short wave infrared.
//
// How a month is worked out, so it is fair and not flattering:
//   1. Only views that see most of the pitch clear of cloud and shadow count (scene classification layer).
//      A half cloudy view would mix two different days across the pitch.
//   2. Each square's reading is compared with the pitch's own typical reading in that same view, then we take
//      the typical (median) difference over the month. Light and season change between views; this cancels it.
//   3. Squares are judged against the pitch's own better turf that month (the 75th percentile), so weak areas
//      show up even when the whole pitch reads green. Brown or bare looking squares and very low vigour count
//      as thin whatever the rest of the pitch is doing.
//   4. Squares that touch the outline are left out (7 m inset), so car parks, paths, stands and hedges next to
//      the pitch cannot bleed in.
//   5. Every month says how sure it is (High, Medium or Low) from how many clear views it had, how much of the
//      pitch they saw and how many squares the pitch has. On the map, squares seen in only one view are paler.
//
// What 10 m squares can and cannot see: a full size pitch is about 100 squares. Worn goalmouths, a thin centre
// or a wet end show up. A brown patch a few metres across is averaged into its square, so small spots belong to
// the aerial photo health map, which works at about 30 cm.

import sharp from 'sharp';
import proj4 from 'proj4';
import { fromUrl } from 'geotiff';
import { trackUsage } from '../usage.js';

const STAC = 'https://earth-search.aws.element84.com/v1/search';
const MONTHS_BACK = 24;
const MAX_VIEWS = 8; // clearest views read per month
const MIN_VIEW_COVER = 0.6; // a view must see this share of the pitch to count
const INSET_M = 7; // a 10 m square centred this far in sits wholly inside the outline
const REF_Q = 0.75; // the pitch's own better turf
const SOFT_DROP = 0.02; // this far below the better turf is moderate
const WEAK_DROP = 0.045; // this far below is thin
const BROWN_BSI = -0.12; // bare soil index above this looks brown or bare
const LOW_ABS = 0.6; // vigour below this is thin anywhere
const FAIR_ABS = 0.7; // vigour below this is at best moderate
// Scene classification values we skip: no data, saturated, cloud shadow, clouds, cirrus, snow
const SKIP_SCL = new Set([0, 1, 3, 8, 9, 10, 11]);

// How sure a month is: High needs three or more clear views over most of a pitch of a fair size
export function confidenceOf({ views = 0, coverage = 0, squares = 0 }) {
  if (!views || !squares) return null;
  if (views >= 3 && coverage >= 0.85 && squares >= 30) return 'High';
  if (views === 1 || coverage < 0.7 || squares < 12) return 'Low';
  return 'Medium';
}

// Kept for the chart and the older colour ramp
export const STRONG = 0.75;
export const MODERATE = 0.6;

// On unless switched off: there are no keys to set any more
export const sentinelEnabled = () => process.env.SATELLITE_MONTHS !== 'off';

// ---------- Geometry ----------

function utmFor(geo) {
  const lon = geo.reduce((s, p) => s + p[1], 0) / geo.length;
  const zone = Math.floor((lon + 180) / 6) + 1;
  const epsg = 32600 + zone;
  const def = `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`;
  return {
    epsg,
    toUtm: (lat, lo) => proj4('EPSG:4326', def, [lo, lat]),
    toGeo: (x, y) => proj4(def, 'EPSG:4326', [x, y])
  };
}

function insidePoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function edgeDistance(poly, x, y) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return d;
}

// The 10 m grid around the pitch, lined up with the satellite's own pixels (20 m so the 20 m bands line up too)
function gridFor(geo) {
  const utm = utmFor(geo);
  const pts = geo.map(([lat, lon]) => utm.toUtm(lat, lon));
  const pad = 40;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const gx0 = Math.floor((Math.min(...xs) - pad) / 20) * 20;
  const gx1 = Math.ceil((Math.max(...xs) + pad) / 20) * 20;
  const gy0 = Math.floor((Math.min(...ys) - pad) / 20) * 20;
  const gy1 = Math.ceil((Math.max(...ys) + pad) / 20) * 20;
  const W = (gx1 - gx0) / 10;
  const H = (gy1 - gy0) / 10;
  // The squares we measure: well inside the outline. A very small outline keeps every square inside it.
  const cells = [];
  const all = [];
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const x = gx0 + c * 10 + 5;
      const y = gy1 - r * 10 - 5;
      if (!insidePoly(pts, x, y)) continue;
      all.push(r * W + c);
      if (edgeDistance(pts, x, y) >= INSET_M) cells.push(r * W + c);
    }
  }
  const inset = cells.length >= 8 ? INSET_M : 0;
  return { utm, pts, gx0, gx1, gy0, gy1, W, H, cells: cells.length >= 8 ? cells : all, inset };
}

// ---------- Reading the archive ----------

async function search(grid, month, maxViews = MAX_VIEWS) {
  const [y, m] = month.split('-').map(Number);
  const end = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const [lon0, lat0] = grid.utm.toGeo(grid.gx0, grid.gy0);
  const [lon1, lat1] = grid.utm.toGeo(grid.gx1, grid.gy1);
  const res = await fetch(STAC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      collections: ['sentinel-2-l2a'],
      bbox: [Math.min(lon0, lon1), Math.min(lat0, lat1), Math.max(lon0, lon1), Math.max(lat0, lat1)],
      datetime: `${month}-01T00:00:00Z/${month}-${String(end).padStart(2, '0')}T23:59:59Z`,
      query: { 'eo:cloud_cover': { lt: 95 } },
      limit: 50
    }),
    signal: AbortSignal.timeout(30000)
  });
  trackUsage({ provider: 'earth_search', operation: 'scene_search', units: 1, unitName: 'call', costUsd: 0 });
  if (!res.ok) throw userError('Could not reach the satellite archive. Try again in a minute.', 502);
  const json = await res.json();
  const code = `EPSG:${grid.utm.epsg}`;
  return (json.features || [])
    .filter((f) => f.properties['proj:epsg'] === grid.utm.epsg || f.properties['proj:code'] === code)
    .sort((a, b) => a.properties['eo:cloud_cover'] - b.properties['eo:cloud_cover'])
    .slice(0, maxViews);
}

async function readBand(grid, url) {
  const img = await (await fromUrl(url)).getImage();
  const [ox, oy] = img.getOrigin();
  const [rx, ry] = img.getResolution();
  const x0 = Math.floor((grid.gx0 - ox) / rx);
  const x1 = Math.ceil((grid.gx1 - ox) / rx);
  const y0 = Math.floor((grid.gy1 - oy) / ry);
  const y1 = Math.ceil((grid.gy0 - oy) / ry);
  const [data] = await img.readRasters({ window: [x0, y0, x1, y1] });
  const step = Math.round(rx / 10);
  const w = x1 - x0;
  return (r, c) => data[Math.floor(r / step) * w + Math.floor(c / step)];
}

// One view: vigour, bare soil and moisture for every measured square (null where cloudy)
async function readView(grid, item) {
  const [blue, red, nir, swir, scl] = await Promise.all(['blue', 'red', 'nir', 'swir16', 'scl'].map((k) => readBand(grid, item.assets[k].href)));
  trackUsage({ provider: 'earth_search', operation: 'scene_read', units: 1, unitName: 'view', costUsd: 0 });
  const view = new Map();
  for (const i of grid.cells) {
    const r = Math.floor(i / grid.W);
    const c = i % grid.W;
    if (SKIP_SCL.has(scl(r, c))) continue;
    const B = blue(r, c);
    const R = red(r, c);
    const N = nir(r, c);
    const S = swir(r, c);
    if (!(N > 0 && R > 0)) continue;
    view.set(i, { v: (N - R) / (N + R), b: (S + R - (N + B)) / (S + R + N + B || 1), m: (N - S) / (N + S || 1) });
  }
  return view;
}

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};
const quantile = (a, q) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

function classify(x) {
  if (x.v < LOW_ABS || x.dev < -WEAK_DROP || x.b > BROWN_BSI) return 'thin';
  if (x.v < FAIR_ABS || x.dev < -SOFT_DROP) return 'moderate';
  return 'strong';
}

// One month for one pitch: the summary and every measured square
async function readMonth(grid, month, maxViews = MAX_VIEWS) {
  const items = await search(grid, month, maxViews);
  const views = [];
  for (const it of items) {
    try {
      const view = await readView(grid, it);
      if (view.size / grid.cells.length >= MIN_VIEW_COVER) views.push(view);
    } catch (err) {
      console.error(`Satellite view ${it.id} skipped:`, err.message);
    }
  }
  if (!views.length) return { month, ndvi: null, coverage: 0, strongPct: null, moderatePct: null, thinPct: null, views: 0, confidence: null, squares: [] };

  const typical = views.map((view) => median([...view.values()].map((x) => x.v)));
  const squares = [];
  for (const i of grid.cells) {
    const v = [];
    const dv = [];
    const b = [];
    const m = [];
    views.forEach((view, k) => {
      const x = view.get(i);
      if (!x) return;
      v.push(x.v);
      dv.push(x.v - typical[k]);
      b.push(x.b);
      m.push(x.m);
    });
    if (v.length) squares.push({ i, n: v.length, v: median(v), dv: median(dv), b: median(b), m: median(m) });
  }
  const ref = quantile(squares.map((x) => x.dv), REF_Q);
  const count = { strong: 0, moderate: 0, thin: 0 };
  let brown = 0;
  for (const x of squares) {
    x.dev = x.dv - ref;
    x.cls = classify(x);
    count[x.cls]++;
    if (x.b > BROWN_BSI) brown++;
  }
  const pct = (n) => Math.round((n / squares.length) * 1000) / 10;
  const coverage = round3(squares.length / grid.cells.length);
  return {
    month,
    ndvi: round3(median(squares.map((x) => x.v))),
    coverage,
    views: views.length,
    confidence: confidenceOf({ views: views.length, coverage, squares: grid.cells.length }),
    strongPct: pct(count.strong),
    moderatePct: pct(count.moderate),
    thinPct: pct(count.thin),
    brownPct: pct(brown),
    moisture: round3(median(squares.map((x) => x.m))),
    squares
  };
}

function monthsList(n) {
  const d = new Date();
  return Array.from({ length: n }, (_, k) => {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (n - 1 - k), 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

// A few months at a time, so a slow archive never holds everything up and we are gentle with it
async function pool(list, size, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < list.length) {
        const k = next++;
        out[k] = await fn(list[k]);
      }
    })
  );
  return out;
}

// ---------- What the rest of the app uses ----------

// Readings inside the pitch for the months asked for, oldest first. Fewer views a month is quicker and is
// enough for older years, which only feed the pitch's own normal.
export async function readMonths(geo, list, { maxViews = MAX_VIEWS, at = 4, onMonth = null } = {}) {
  const grid = gridFor(geo);
  const months = await pool(list, at, async (month) => {
    let summary;
    try {
      const { squares, ...rest } = await readMonth(grid, month, maxViews);
      summary = rest;
    } catch (err) {
      console.error(`Satellite month ${month} skipped:`, err.message);
      summary = { month, ndvi: null, coverage: 0, failed: true };
    }
    if (onMonth) await onMonth(summary);
    return summary;
  });
  return months.sort((a, b) => a.month.localeCompare(b.month));
}

// Monthly readings inside the pitch for the last two years, oldest first
export async function monthlyNdvi(geo) {
  return readMonths(geo, monthsList(MONTHS_BACK));
}

// The older months that build a pitch's own normal: from three to six years back (the last two years are read anyway)
export const HISTORY_YEARS = 4;
export function historyMonthsList() {
  return monthsList(MONTHS_BACK + HISTORY_YEARS * 12).slice(0, HISTORY_YEARS * 12);
}

// Colour ramp on how far each square sits below the pitch's own better turf
const STOPS = [
  [-0.1, [190, 35, 35]],
  [-0.06, [214, 80, 48]],
  [-0.045, [214, 170, 50]],
  [-0.03, [150, 185, 70]],
  [-0.012, [60, 170, 80]],
  [0.01, [28, 135, 68]]
];
const BROWN = [150, 85, 40];

function colour(x) {
  if (x.b > BROWN_BSI) return BROWN;
  let d = x.dev;
  if (x.v < FAIR_ABS) d = Math.min(d, -0.045);
  if (x.v < LOW_ABS) d = Math.min(d, -0.1);
  if (d <= STOPS[0][0]) return STOPS[0][1];
  for (let i = 1; i < STOPS.length; i++) {
    if (d <= STOPS[i][0]) {
      const t = (d - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]);
      return STOPS[i - 1][1].map((a, k) => Math.round(a + (STOPS[i][1][k] - a) * t));
    }
  }
  return STOPS[STOPS.length - 1][1];
}

// Coloured map of the pitch for one month: only the measured squares, cut cleanly to the measured area
export async function monthImage(geo, month) {
  const grid = gridFor(geo);
  const data = await readMonth(grid, month);
  if (!data.squares.length) throw userError('Too cloudy that month for a clear view', 404);
  const { W, H } = grid;
  // A square seen in only one clear view is less sure, so it is drawn paler (when the month had more views to compare)
  const coloured = data.squares.map((x) => ({ r: Math.floor(x.i / W), c: x.i % W, col: colour(x), a: x.n < 2 && data.views > 1 ? 140 : 230 }));
  // Every square takes the colour of the nearest measured one, so smoothing has no dark rim; the mask then cuts it
  const px = Buffer.alloc(W * H * 4);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      let best = coloured[0];
      let bd = Infinity;
      for (const x of coloured) {
        const d = (x.r - r) ** 2 + (x.c - c) ** 2;
        if (d < bd) {
          bd = d;
          best = x;
        }
      }
      const k = (r * W + c) * 4;
      px[k] = best.col[0];
      px[k + 1] = best.col[1];
      px[k + 2] = best.col[2];
      px[k + 3] = best.a;
    }
  }
  const UP = 8;
  const mask = Buffer.alloc(W * UP * H * UP * 4);
  for (let r = 0; r < H * UP; r++) {
    for (let c = 0; c < W * UP; c++) {
      const x = grid.gx0 + ((c + 0.5) / UP) * 10;
      const y = grid.gy1 - ((r + 0.5) / UP) * 10;
      const k = (r * W * UP + c) * 4;
      mask[k] = mask[k + 1] = mask[k + 2] = 255;
      mask[k + 3] = insidePoly(grid.pts, x, y) && edgeDistance(grid.pts, x, y) >= grid.inset - 5 ? 255 : 0;
    }
  }
  const png = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .resize(W * UP, H * UP, { kernel: 'cubic' })
    .composite([{ input: mask, raw: { width: W * UP, height: H * UP, channels: 4 }, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const [west, south] = grid.utm.toGeo(grid.gx0, grid.gy0);
  const [east, north] = grid.utm.toGeo(grid.gx1, grid.gy1);
  return { png, bounds: [[south, west], [north, east]] };
}

function round3(v) {
  return v === null || v === undefined ? null : Math.round(v * 1000) / 1000;
}

function userError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}
