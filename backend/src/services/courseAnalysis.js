// oramara/backend/src/services/courseAnalysis.js
// Measures one surface of a golf hole (a tee, a fairway or the green) from the aerial photo, and works out the
// hole and course scores and plain advice from the results. Uses the same hue method as the pitches
// (turfAnalysis.js), so a green is judged against its own better turf and works in any light.
// Rule based: no AI tokens, so a whole course costs nothing to analyse.

import sharp from 'sharp';
import { captureArea, areaM2, latLonToPixel } from './imagery.js';
import { analysePitch, polygonMask } from './turfAnalysis.js';

// How far inside the outline we measure: collars, tee box edges and the semi rough are left out
const INSET_M = { green: 1, tee: 0.5, fairway: 2 };
// Closest zoom tried first: greens and tees are small, so they get the sharpest photo there is
const ZOOMS = { green: [20, 19, 18], tee: [20, 19, 18], fairway: [19, 18, 17] };
// A hole's score: the green matters most to golfers, then the fairway, then the tees
export const WEIGHTS = { green: 0.5, fairway: 0.3, tee: 0.2 };
export const KINDS = ['tee', 'fairway', 'green'];
// Golf turf is more yellow than a pitch: worn means clearly brown against the surface's own better turf.
// Fairways are cut higher, mix fescue, bent and meadow grass and are photographed from further away, so their
// steps are half as wide again; greens and tees keep the pitch steps.
const BROWN_DROP = { green: 18, tee: 18, fairway: 22 };
const TOLERANCE = { green: 1, tee: 1, fairway: 1.5 };
const OVERLAY_MAX_PX = 520; // map overlays are kept small so a whole course loads quickly
const PREVIEW_MAX_PX = 420; // the photo shown on the printed report

const bboxOf = (poly) => {
  const lats = poly.map((p) => p[0]);
  const lons = poly.map((p) => p[1]);
  return [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)];
};
const overlaps = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

// Bunkers, water (and for a fairway its green and tees) that touch this surface, as pixel polygons on the captured photo
function hazardPixels(shot, poly, hazards) {
  const box = bboxOf(poly);
  return (hazards || [])
    .filter((h) => Array.isArray(h) && h.length >= 3 && overlaps(bboxOf(h), box))
    .slice(0, 60)
    .map((h) => h.map(([lat, lon]) => latLonToPixel(shot, lat, lon)));
}

// One surface: capture, measure, shrink the images. Returns the numbers and the two small images.
export async function analyseSurface(kind, poly, hazards = []) {
  let lastErr = null;
  for (const zoom of ZOOMS[kind] || [19, 18]) {
    try {
      const shot = await captureArea(poly, [], { maxZoom: zoom });
      const res = await analysePitch(shot.image, shot.polygon, shot.width, {
        metresPerPixel: shot.metresPerPixel,
        insetPx: (INSET_M[kind] || 1) / shot.metresPerPixel,
        minPixels: 60,
        excludePx: hazardPixels(shot, poly, hazards),
        brownDrop: BROWN_DROP[kind] ?? 18,
        tolerance: TOLERANCE[kind] ?? 1,
        markZones: false,
        drawExcluded: false
      });
      // A grey "no imagery" picture is mostly left out as paint or shadow: try the next zoom down
      if (res.skippedPct > 60) throw new Error(`zoom ${shot.zoom} photo has no usable grass`);
      const overlay = await sharp(res.overlay)
        .resize({ width: OVERLAY_MAX_PX, height: OVERLAY_MAX_PX, fit: 'inside', withoutEnlargement: true })
        .png({ palette: true, quality: 80, compressionLevel: 9 })
        .toBuffer();
      const preview = await sharp(res.heatmap)
        .resize({ width: PREVIEW_MAX_PX, height: PREVIEW_MAX_PX, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 78 })
        .toBuffer();
      const worn = res.brownPct || 0;
      return {
        bounds: shot.bounds,
        zoom: shot.zoom,
        areaM2: Math.round(areaM2(poly)),
        score: res.score,
        healthyPct: res.healthyPct,
        stressedPct: res.moderatePct,
        distressedPct: Math.max(0, Math.round((res.stressedPct - worn) * 10) / 10),
        wornPct: worn,
        overlay,
        preview
      };
    } catch (err) {
      if (err.expose && /too big/.test(err.message)) throw err;
      lastErr = err;
    }
  }
  throw lastErr || new Error('No usable photo');
}

// ---------- Bunkers ----------
// A bunker is judged on its sand, not its grass: how much of it is clean sand, how much has grass or weeds creeping in,
// and how much looks wet, dark or bare of sand (washouts, standing water, stones). Saved in the same columns as turf:
// healthy_pct is clean sand, stressed_pct grass or weeds, distressed_pct wet or dark, worn_pct is not used.
const BUNKER_INSET_M = 0.6; // the grass lip round the edge is not the bunker
const SAND_COLOUR = [236, 214, 160];
const GRASS_COLOUR = [40, 150, 72];
const DARK_COLOUR = [70, 90, 130];

// Shrinks a mask by n pixels, so a ragged bunker outline loses its grass lip evenly
function erode(mask, W, H, n) {
  let cur = mask;
  for (let k = 0; k < n; k++) {
    const next = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        next[i] = cur[i] && cur[i - 1] && cur[i + 1] && cur[i - W] && cur[i + W] ? 1 : 0;
      }
    }
    cur = next;
  }
  return cur;
}

const ALIGN_M = 5;

// Best shift (in pixels, up to r each way) that puts the mask over the brightest ground
function alignToSand(mask, data, W, H, r) {
  const pts = [];
  for (let i = 0; i < W * H; i++) if (mask[i]) pts.push(i);
  if (!pts.length || r < 1) return [0, 0];
  const luma = new Float32Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 3) {
    const [rr, g, b] = [data[p], data[p + 1], data[p + 2]];
    // sand is bright and not green
    luma[i] = 0.299 * rr + 0.587 * g + 0.114 * b - (g > rr + 3 ? 40 : 0);
  }
  const score = (dx, dy) => {
    let t = 0;
    for (const i of pts) {
      const x = (i % W) + dx;
      const y = Math.floor(i / W) + dy;
      t += x < 0 || y < 0 || x >= W || y >= H ? 0 : luma[y * W + x];
    }
    return t / pts.length;
  };
  let best = [0, 0];
  let bs = score(0, 0) + 3; // stay put unless a shift is clearly brighter
  const step = Math.max(1, Math.round(r / 8));
  for (let dy = -r; dy <= r; dy += step) {
    for (let dx = -r; dx <= r; dx += step) {
      const v = score(dx, dy);
      if (v > bs) {
        bs = v;
        best = [dx, dy];
      }
    }
  }
  // fine tune round the best coarse shift
  const [cx, cy] = best;
  for (let dy = cy - step; dy <= cy + step; dy++) {
    for (let dx = cx - step; dx <= cx + step; dx++) {
      if (Math.hypot(dx, dy) > r) continue;
      const v = score(dx, dy);
      if (v > bs) {
        bs = v;
        best = [dx, dy];
      }
    }
  }
  return best;
}

function shiftMask(mask, W, H, dx, dy) {
  if (!dx && !dy) return mask;
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) out[ny * W + nx] = 1;
    }
  }
  return out;
}

export async function analyseBunker(poly) {
  let lastErr = null;
  for (const zoom of [20, 19, 18]) {
    try {
      // Pot bunkers can be a few metres across: a 24 m square round them sets the photo size, with room to shift
      const c = [poly.reduce((t, q) => t + q[0], 0) / poly.length, poly.reduce((t, q) => t + q[1], 0) / poly.length];
      const dLat = 12 / 111320;
      const dLon = dLat / Math.cos((c[0] * Math.PI) / 180);
      const frame = [[c[0] + dLat, c[1] - dLon], [c[0] + dLat, c[1] + dLon], [c[0] - dLat, c[1] + dLon], [c[0] - dLat, c[1] - dLon]];
      const shot = await captureArea(poly, frame, { maxZoom: zoom });
      const { data, info } = await sharp(shot.image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const W = info.width;
      const H = info.height;
      // Map outlines and the photo can sit a few metres apart. Sand is the brightest thing on a course,
      // so the outline is slid up to 5 m to where it covers the brightest ground, then measured there.
      const raw = polygonMask(shot.polygon, W, H);
      const [dx, dy] = alignToSand(raw, data, W, H, Math.round(ALIGN_M / shot.metresPerPixel));
      const full = shiftMask(raw, W, H, dx, dy);
      const outlinePx = shot.polygon.map(([x, y]) => [x + dx, y + dy]);
      let mask = erode(full, W, H, Math.round(BUNKER_INSET_M / shot.metresPerPixel));
      if (mask.reduce((t, v) => t + v, 0) < 40) mask = full; // a tiny pot bunker keeps its whole outline
      const total = mask.reduce((t, v) => t + v, 0);
      if (total < 20) throw new Error('bunker too small to measure');

      // Grass: green leads red and blue. Dark: well below the bunker's own bright sand.
      const isGrass = (r, g, b) => g > r + 3 && g > b + 8 && (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, Math.max(r, g, b)) > 0.1;
      const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
      const hist = new Uint32Array(256);
      let grey = 0;
      for (let i = 0, p = 0; i < W * H; i++, p += 3) {
        if (!mask[i]) continue;
        const [r, g, b] = [data[p], data[p + 1], data[p + 2]];
        if (!isGrass(r, g, b)) hist[Math.round(luma(r, g, b))]++;
        if (Math.max(r, g, b) - Math.min(r, g, b) < 10 && Math.max(r, g, b) > 120) grey++;
      }
      // A grey "no imagery" picture has nothing to measure: try the next zoom down
      if (grey / total > 0.6) throw new Error(`zoom ${shot.zoom} photo has no detail`);
      let seen = 0;
      let ref = 200;
      const count = hist.reduce((t, v) => t + v, 0);
      for (let v = 0; v < 256; v++) {
        seen += hist[v];
        if (count && seen >= count * 0.75) {
          ref = v;
          break;
        }
      }
      let sand = 0;
      let grass = 0;
      let dark = 0;
      const out = Buffer.from(data);
      const overlay = Buffer.alloc(W * H * 4);
      for (let i = 0, p = 0; i < W * H; i++, p += 3) {
        if (!mask[i]) continue;
        const [r, g, b] = [data[p], data[p + 1], data[p + 2]];
        let col;
        if (isGrass(r, g, b)) {
          grass++;
          col = GRASS_COLOUR;
        } else if (luma(r, g, b) < Math.min(ref * 0.62, 150)) {
          dark++;
          col = DARK_COLOUR;
        } else {
          sand++;
          col = SAND_COLOUR;
        }
        const a = col === SAND_COLOUR ? 0.25 : 0.65;
        out[p] = Math.round(r * (1 - a) + col[0] * a);
        out[p + 1] = Math.round(g * (1 - a) + col[1] * a);
        out[p + 2] = Math.round(b * (1 - a) + col[2] * a);
        overlay.set([col[0], col[1], col[2], col === SAND_COLOUR ? 60 : 210], i * 4);
      }
      const outline = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><polygon points="${outlinePx.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#ffffff" stroke-width="${Math.max(2, W / 300)}"/></svg>`
      );
      const pct = (v) => Math.round((v / total) * 1000) / 10;
      const preview = await sharp(out, { raw: { width: W, height: H, channels: 3 } })
        .composite([{ input: outline }])
        .resize({ width: PREVIEW_MAX_PX, height: PREVIEW_MAX_PX, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 78 })
        .toBuffer();
      const overlayPng = await sharp(overlay, { raw: { width: W, height: H, channels: 4 } })
        .resize({ width: OVERLAY_MAX_PX, height: OVERLAY_MAX_PX, fit: 'inside', withoutEnlargement: true })
        .png({ palette: true, quality: 80, compressionLevel: 9 })
        .toBuffer();
      return {
        bounds: shot.bounds,
        zoom: shot.zoom,
        areaM2: Math.round(areaM2(poly)),
        score: Math.round((sand / total) * 100),
        healthyPct: pct(sand),
        stressedPct: pct(grass),
        distressedPct: pct(dark),
        wornPct: 0,
        overlay: overlayPng,
        preview
      };
    } catch (err) {
      if (err.expose && /too big/.test(err.message)) throw err;
      lastErr = err;
    }
  }
  throw lastErr || new Error('No usable photo');
}

// ---------- Scores ----------

const round = (v) => Math.round(v);
const round1 = (v) => Math.round(v * 10) / 10;

// Area weighted average of a set of measured surfaces
function blend(list) {
  const done = list.filter((s) => Number.isFinite(s.score));
  if (!done.length) return null;
  const total = done.reduce((t, s) => t + (s.area_m2 || 1), 0);
  const avg = (k) => done.reduce((t, s) => t + Number(s[k] || 0) * (s.area_m2 || 1), 0) / total;
  return {
    score: round(avg('score')),
    healthyPct: round1(avg('healthy_pct')),
    stressedPct: round1(avg('stressed_pct')),
    distressedPct: round1(avg('distressed_pct')),
    wornPct: round1(avg('worn_pct')),
    areaM2: round(total),
    count: done.length
  };
}

function weighted(parts) {
  let t = 0;
  let w = 0;
  for (const k of KINDS) {
    if (parts[k] && Number.isFinite(parts[k].score)) {
      t += parts[k].score * WEIGHTS[k];
      w += WEIGHTS[k];
    }
  }
  return w ? round(t / w) : null;
}

export function band(score) {
  if (!Number.isFinite(score)) return 'none';
  if (score >= 80) return 'good';
  if (score >= 65) return 'fair';
  return 'poor';
}

// Plain advice for one surface, from its scores. Words: Healthy, Stressed, Distressed, Worn.
export function adviceFor(kind, s) {
  if (!s || !Number.isFinite(s.score)) return [];
  const out = [];
  if (kind === 'bunker') {
    if (s.stressedPct >= 12) out.push('Grass and weeds are creeping into the bunkers: re-edge the faces and clear the base.');
    if (s.distressedPct >= 20) out.push('Some sand looks wet, dark or thin: check the drainage after rain, then rake and top up the sand.');
    if (!out.length) out.push('The bunker sand looks clean. Keep raking and edging on the usual rounds.');
    return out;
  }
  const name = { green: 'green', tee: 'tees', fairway: 'fairway' }[kind];
  const weak = (s.distressedPct || 0) + (s.wornPct || 0);
  if (s.wornPct >= 6) {
    out.push(
      kind === 'green'
        ? 'Worn patches on the green: check for disease, wear at the hole positions and dry spots, then hollow tine and overseed with fescue and bent in early autumn.'
        : kind === 'tee'
          ? 'Worn areas on the tees: divot repair with seed and sand mix after each busy weekend, and move the markers more often.'
          : 'Worn patches on the fairway: look for drought stress on mounds, traffic routes and divot areas. Overseed and top dress in autumn.'
    );
  }
  if (weak >= 15 && s.wornPct < 6) {
    out.push(`Distressed turf on the ${name}: check moisture and compaction, then a light feed and Oramara Seaweed Biostimulant at the recovery rate every two weeks until it greens up.`);
  }
  if (s.stressedPct >= 25) {
    out.push(`A quarter of the ${name} looks stressed and paler than its best turf. Regular Oramara Seaweed Biostimulant helps the grass root deeper and hold its colour through dry spells.`);
  }
  if (!out.length) {
    out.push(
      s.score >= 80
        ? `The ${name} look${kind === 'green' ? 's' : ''} healthy. Keep to the maintenance rate of Oramara Seaweed Biostimulant every two to four weeks to hold it there.`
        : `The ${name} ${kind === 'green' ? 'is' : 'are'} fair. Watch the paler areas and keep to a steady feeding and biostimulant routine.`
    );
  }
  return out;
}

// Hole and course scores, holes needing most work and the measured areas.
// holes: the course layout; surfaces: rows from course_surfaces
export function summarise(holes, surfaces) {
  const byHole = new Map();
  for (const s of surfaces) {
    if (!byHole.has(s.hole)) byHole.set(s.hole, []);
    byHole.get(s.hole).push(s);
  }
  const holeRows = holes.map((h) => {
    const list = byHole.get(h.n) || [];
    const parts = {};
    for (const k of KINDS) parts[k] = blend(list.filter((s) => s.kind === k));
    const score = weighted(parts); // turf only: the bunkers are scored on their own
    parts.bunker = blend(list.filter((s) => s.kind === 'bunker'));
    return {
      n: h.n,
      par: h.par,
      lengthM: h.lengthM || null,
      score,
      band: band(score),
      green: parts.green,
      fairway: parts.fairway,
      tee: parts.tee,
      bunker: parts.bunker,
      advice: Object.fromEntries([...KINDS, 'bunker'].map((k) => [k, adviceFor(k, parts[k])])),
      errors: list.filter((s) => s.error).map((s) => `${s.kind}: ${s.error}`)
    };
  });

  const all = (k) => surfaces.filter((s) => s.kind === k);
  const byKind = Object.fromEntries(KINDS.map((k) => [k, blend(all(k))]));
  const score = weighted(byKind);
  const measured = holeRows.filter((h) => Number.isFinite(h.score));
  const worstHoles = [...measured].sort((a, b) => a.score - b.score).slice(0, 3).map((h) => h.n);
  const worstGreens = measured
    .filter((h) => h.green)
    .sort((a, b) => a.green.score - b.green.score)
    .slice(0, 3)
    .map((h) => h.n);
  const wornM2 = Object.fromEntries(
    KINDS.map((k) => [k, round(all(k).reduce((t, s) => t + ((Number(s.worn_pct) || 0) + (Number(s.distressed_pct) || 0)) / 100 * (s.area_m2 || 0), 0))])
  );

  return {
    score,
    band: band(score),
    greens: byKind.green,
    fairways: byKind.fairway,
    tees: byKind.tee,
    bunkers: blend(all('bunker')),
    worstBunkers: measured
      .filter((h) => h.bunker)
      .sort((a, b) => a.bunker.score - b.bunker.score)
      .slice(0, 3)
      .map((h) => h.n),
    holes: holeRows,
    holesMeasured: measured.length,
    worstHoles,
    worstGreens,
    weakM2: wornM2,
    failed: surfaces.filter((s) => s.error).length
  };
}
