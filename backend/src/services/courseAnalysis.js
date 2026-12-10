// oramara/backend/src/services/courseAnalysis.js
// Measures one surface of a golf hole (a tee, a fairway or the green) from the aerial photo, and works out the
// hole and course scores and plain advice from the results. Uses the same hue method as the pitches
// (turfAnalysis.js), so a green is judged against its own better turf and works in any light.
// Rule based: no AI tokens, so a whole course costs nothing to analyse.

import sharp from 'sharp';
import { captureArea, areaM2, latLonToPixel } from './imagery.js';
import { analysePitch } from './turfAnalysis.js';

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
    const score = weighted(parts);
    return {
      n: h.n,
      par: h.par,
      lengthM: h.lengthM || null,
      score,
      band: band(score),
      green: parts.green,
      fairway: parts.fairway,
      tee: parts.tee,
      advice: Object.fromEntries(KINDS.map((k) => [k, adviceFor(k, parts[k])])),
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
    holes: holeRows,
    holesMeasured: measured.length,
    worstHoles,
    worstGreens,
    weakM2: wornM2,
    failed: surfaces.filter((s) => s.error).length
  };
}
