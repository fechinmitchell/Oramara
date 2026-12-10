// oramara/backend/src/routes/courses.js
// Golf courses analysed hole by hole. The admin finds the course on OpenStreetMap (or draws it), saves the layout,
// then analyses one hole at a time so progress shows and no single request runs too long.
import { Router } from 'express';
import { query } from '../db.js';
import { wrap, badRequest } from './wrap.js';
import { findCourse } from '../services/golfCourse.js';
import { renumberCourse, parseScorecard } from '../services/holeOrder.js';
import { findHoleBunkers } from '../services/courseBunkers.js';
import { analyseSurface, analyseBunker, summarise } from '../services/courseAnalysis.js';
import { photoDate, IMAGERY_SOURCE } from '../services/imagery.js';
import { setUsageContext } from '../usage.js';

const router = Router();
const MAX_HOLES = 36;
const MAX_TEES = 6;
const MAX_FAIRWAYS = 4;
const MAX_BUNKERS = 20;

// ---------- Cleaning what the browser sends ----------

function cleanPoly(input, max = 400) {
  if (!Array.isArray(input)) return [];
  return input
    .map((p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lng ?? p?.lon)]))
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180)
    .slice(0, max);
}

const polyList = (list, max) => (Array.isArray(list) ? list : []).map((p) => cleanPoly(p)).filter((p) => p.length >= 3).slice(0, max);

function cleanHoles(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const h of input.slice(0, MAX_HOLES)) {
    const n = Math.round(Number(h?.n));
    if (!Number.isFinite(n) || n < 1 || n > 99 || seen.has(n)) continue;
    seen.add(n);
    const par = [3, 4, 5, 6].includes(Number(h.par)) ? Number(h.par) : 4;
    const green = cleanPoly(h.green);
    out.push({
      n,
      par,
      lengthM: Number.isFinite(Number(h.lengthM)) ? Math.round(Number(h.lengthM)) : null,
      name: h.name ? String(h.name).slice(0, 60) : null,
      line: cleanPoly(h.line, 50),
      green: green.length >= 3 ? green : null,
      tees: polyList(h.tees, MAX_TEES),
      fairways: polyList(h.fairways, MAX_FAIRWAYS),
      bunkers: polyList(h.bunkers, MAX_BUNKERS)
    });
  }
  return out.sort((a, b) => a.n - b.n);
}

function cleanPoint(p) {
  const [pt] = cleanPoly(p ? [p] : []);
  return pt || null;
}

// The scorecard as pasted: hole lengths, pars and the unit. Kept as text so the page can show it again.
function cleanScorecard(input) {
  if (!input || typeof input !== 'object') return null;
  const lengths = String(input.lengths || '').slice(0, 2000);
  const pars = String(input.pars || '').slice(0, 1000);
  if (!lengths.trim() && !pars.trim()) return null;
  return { lengths, pars, unit: input.unit === 'm' ? 'm' : 'yd' };
}

// ---------- Loading ----------

const dataUrl = (buf, type) => (buf ? `data:${type};base64,${buf.toString('base64')}` : null);

// The course with every surface. previews: include the report photos too (the map only needs the overlays).
async function loadCourse(id, { previews = false } = {}) {
  const c = (await query('SELECT * FROM courses WHERE id = $1', [id])).rows[0];
  if (!c) return null;
  const lead = c.lead_id ? (await query('SELECT id, name, county, type, lat, lon FROM leads WHERE id = $1', [c.lead_id])).rows[0] : null;
  const rows = (
    await query(
      `SELECT id, hole, kind, idx, geo_polygon, bounds, area_m2, zoom, score, healthy_pct, stressed_pct, distressed_pct, worn_pct,
         overlay_png, ${previews ? 'preview_jpg' : 'NULL::bytea AS preview_jpg'}, error, created_at
       FROM course_surfaces WHERE course_id = $1 ORDER BY hole, kind, idx`,
      [id]
    )
  ).rows;
  const surfaces = rows.map((s) => ({
    id: s.id,
    hole: s.hole,
    kind: s.kind,
    idx: s.idx,
    geo_polygon: s.geo_polygon,
    bounds: s.bounds,
    area_m2: s.area_m2,
    zoom: s.zoom,
    score: s.score,
    healthy_pct: num(s.healthy_pct),
    stressed_pct: num(s.stressed_pct),
    distressed_pct: num(s.distressed_pct),
    worn_pct: num(s.worn_pct),
    error: s.error,
    overlay: dataUrl(s.overlay_png, 'image/png'),
    preview: dataUrl(s.preview_jpg, 'image/jpeg')
  }));
  return { course: c, lead, surfaces, source: IMAGERY_SOURCE };
}

const num = (v) => (v === null || v === undefined ? null : Number(v));

async function refreshSummary(id) {
  const c = (await query('SELECT holes, summary FROM courses WHERE id = $1', [id])).rows[0];
  const surfaces = (
    await query(
      `SELECT hole, kind, area_m2, score, healthy_pct, stressed_pct, distressed_pct, worn_pct, error FROM course_surfaces WHERE course_id = $1`,
      [id]
    )
  ).rows;
  const summary = { ...summarise(c.holes || [], surfaces), photoDate: c.summary?.photoDate || null, photoResolutionM: c.summary?.photoResolutionM || null };
  await query('UPDATE courses SET summary = $1 WHERE id = $2', [JSON.stringify(summary), id]);
  return summary;
}

// ---------- Routes ----------

// Find the course near a point on OpenStreetMap, with its holes built
router.get(
  '/find',
  wrap(async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw badRequest('Missing map position');
    if (req.query.lead_id) setUsageContext({ leadId: Number(req.query.lead_id) || null });
    res.json(await findCourse(lat, lon));
  })
);

// Courses for a club (newest first), or every saved course
router.get(
  '/',
  wrap(async (req, res) => {
    const params = [];
    const where = [];
    if (req.query.lead_id) where.push(`c.lead_id = $${params.push(Number(req.query.lead_id))}`);
    else where.push('c.saved = true');
    const { rows } = await query(
      `SELECT c.id, c.lead_id, c.label, c.saved, c.created_at, c.analysed_at, jsonb_array_length(c.holes) AS hole_count,
         c.summary->'score' AS score, c.summary->'holesMeasured' AS holes_measured, l.name AS lead_name, l.county AS lead_county
       FROM courses c LEFT JOIN leads l ON l.id = c.lead_id
       WHERE ${where.join(' AND ')} ORDER BY c.created_at DESC LIMIT 200`,
      params
    );
    res.json(rows.map((r) => ({ ...r, score: num(r.score), holes_measured: num(r.holes_measured) })));
  })
);

// Put the holes in playing order. With a scorecard (hole lengths and pars as pasted from the club's card) each
// hole is matched by its length and par; without one, by the walk from green to next tee and the clubhouse.
// Nothing is saved: the page shows the new numbers and the admin saves the layout.
router.post(
  '/order',
  wrap(async (req, res) => {
    const holes = cleanHoles(req.body.holes);
    if (!holes.length) throw badRequest('There are no holes to number yet');
    const sc = cleanScorecard(req.body.scorecard);
    const card = sc ? parseScorecard(sc.lengths, sc.pars, sc.unit) : null;
    if (sc && card.length < 3) throw badRequest('Paste at least three hole lengths from the scorecard, in hole order');
    const result = renumberCourse(holes, { card, clubhouse: cleanPoint(req.body.clubhouse) });
    res.json({ ...result, card });
  })
);

// Find one hole's bunkers in the aerial photo: the sand round its green and round each bunker on the map,
// each redrawn from the sand itself. Nothing is saved: the page swaps the bunkers in and the admin saves the layout.
router.post(
  '/hole-bunkers',
  wrap(async (req, res) => {
    const [hole] = cleanHoles([{ ...req.body.hole, n: 1 }]);
    if (!hole) throw badRequest('No hole sent');
    res.json(await findHoleBunkers(hole));
  })
);

// Start a course: its outline and holes
router.post(
  '/',
  wrap(async (req, res) => {
    const leadId = Number(req.body.lead_id) || null;
    if (leadId && !(await query('SELECT 1 FROM leads WHERE id = $1', [leadId])).rowCount) throw badRequest('Club not found');
    const holes = cleanHoles(req.body.holes);
    const outline = cleanPoly(req.body.outline);
    // Unsaved drafts older than a week are cleared out
    await query(`DELETE FROM courses WHERE saved = false AND created_at < NOW() - INTERVAL '7 days'`);
    const { rows } = await query(
      `INSERT INTO courses (lead_id, label, outline, holes, hazards, source, clubhouse, scorecard)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        leadId,
        req.body.label ? String(req.body.label).slice(0, 120) : null,
        outline.length >= 3 ? JSON.stringify(outline) : null,
        JSON.stringify(holes),
        JSON.stringify(polyList(req.body.hazards, 400)),
        req.body.source ? String(req.body.source).slice(0, 30) : 'drawn',
        JSON.stringify(cleanPoint(req.body.clubhouse)),
        JSON.stringify(cleanScorecard(req.body.scorecard))
      ]
    );
    res.status(201).json(await loadCourse(rows[0].id));
  })
);

// ?holes=1-9 or ?holes=1,4,7: just those holes, with the scores worked out for them alone (a report on part of a course)
function parseHoles(text) {
  const set = new Set();
  for (const part of String(text || '').split(',')) {
    const m = part.trim().match(/^(\d{1,2})(?:-(\d{1,2}))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let n = Math.min(a, b); n <= Math.max(a, b) && set.size < 99; n++) set.add(n);
  }
  return set;
}

router.get(
  '/:id',
  wrap(async (req, res) => {
    const full = await loadCourse(req.params.id, { previews: req.query.previews === '1' });
    if (!full) return res.status(404).json({ error: 'Course not found' });
    const pick = parseHoles(req.query.holes);
    if (pick.size) {
      const c = full.course;
      const holes = (c.holes || []).filter((h) => pick.has(h.n));
      const surfaces = full.surfaces.filter((s) => pick.has(s.hole));
      full.course = {
        ...c,
        holes,
        summary: { ...summarise(holes, surfaces), photoDate: c.summary?.photoDate || null, photoResolutionM: c.summary?.photoResolutionM || null },
        picked: holes.map((h) => h.n)
      };
      full.surfaces = surfaces;
    }
    res.json(full);
  })
);

// Change the layout, name or saved state. Holes whose shapes changed lose their old results.
router.patch(
  '/:id',
  wrap(async (req, res) => {
    const c = (await query('SELECT * FROM courses WHERE id = $1', [req.params.id])).rows[0];
    if (!c) return res.status(404).json({ error: 'Course not found' });
    const sets = [];
    const params = [];
    if (req.body.label !== undefined) sets.push(`label = $${params.push(String(req.body.label).slice(0, 120) || null)}`);
    if (req.body.saved !== undefined) sets.push(`saved = $${params.push(Boolean(req.body.saved))}`);
    if (req.body.scorecard !== undefined) sets.push(`scorecard = $${params.push(JSON.stringify(cleanScorecard(req.body.scorecard)))}`);
    if (req.body.clubhouse !== undefined) sets.push(`clubhouse = $${params.push(JSON.stringify(cleanPoint(req.body.clubhouse)))}`);
    if (req.body.outline !== undefined) {
      const outline = cleanPoly(req.body.outline);
      sets.push(`outline = $${params.push(outline.length >= 3 ? JSON.stringify(outline) : null)}`);
    }
    let changed = false;
    if (req.body.holes !== undefined) {
      const holes = cleanHoles(req.body.holes);
      // Results stay with a hole while its tees, fairway and green are unchanged, and follow it when it is renumbered
      const shape = (h) => JSON.stringify([h.green, h.tees, h.fairways, h.bunkers || []]);
      const oldByShape = new Map();
      for (const h of c.holes || []) if (!oldByShape.has(shape(h))) oldByShape.set(shape(h), h.n);
      const kept = new Set();
      const moves = [];
      for (const h of holes) {
        const old = oldByShape.get(shape(h));
        if (old === undefined || kept.has(old)) continue;
        kept.add(old);
        if (old !== h.n) moves.push([old, h.n]);
      }
      const stale = (c.holes || []).map((h) => h.n).filter((n) => !kept.has(n));
      if (stale.length) await query('DELETE FROM course_surfaces WHERE course_id = $1 AND hole = ANY($2::int[])', [c.id, stale]);
      if (moves.length) {
        await query(
          `UPDATE course_surfaces s SET hole = m.new_n
           FROM (SELECT unnest($2::int[]) AS old_n, unnest($3::int[]) AS new_n) m
           WHERE s.course_id = $1 AND s.hole = m.old_n`,
          [c.id, moves.map((m) => m[0]), moves.map((m) => m[1])]
        );
      }
      sets.push(`holes = $${params.push(JSON.stringify(holes))}`);
      changed = true;
    }
    if (!sets.length) throw badRequest('Nothing to update');
    params.push(c.id);
    await query(`UPDATE courses SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    if (changed) await refreshSummary(c.id);
    res.json(await loadCourse(c.id));
  })
);

router.delete(
  '/:id',
  wrap(async (req, res) => {
    await query('DELETE FROM courses WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  })
);

// Analyse one hole: every tee, fairway and the green, each from its own close up photo
router.post(
  '/:id/holes/:n/analyse',
  wrap(async (req, res) => {
    const c = (await query('SELECT * FROM courses WHERE id = $1', [req.params.id])).rows[0];
    if (!c) return res.status(404).json({ error: 'Course not found' });
    setUsageContext({ leadId: c.lead_id || null });
    const n = Number(req.params.n);
    const hole = (c.holes || []).find((h) => h.n === n);
    if (!hole) throw badRequest(`Hole ${n} is not on this course`);

    const jobs = [
      ...(hole.green ? [['green', 0, hole.green]] : []),
      ...hole.fairways.map((p, i) => ['fairway', i, p]),
      ...hole.tees.map((p, i) => ['tee', i, p]),
      ...(hole.bunkers || []).map((p, i) => ['bunker', i, p])
    ];
    if (!jobs.length) throw badRequest(`Draw the green, a fairway, a tee or a bunker for hole ${n} first`);

    // Fairway outlines often run over their green, aprons and tees: those are left out of a fairway's measurement
    const smallSurfaces = (c.holes || []).flatMap((h) => [...(h.green ? [h.green] : []), ...h.tees, ...(h.bunkers || [])]);
    await query('DELETE FROM course_surfaces WHERE course_id = $1 AND hole = $2', [c.id, n]);
    for (const [kind, idx, poly] of jobs) {
      try {
        const leaveOut = kind === 'fairway' ? [...(c.hazards || []), ...smallSurfaces] : c.hazards || [];
        const r = kind === 'bunker' ? await analyseBunker(poly) : await analyseSurface(kind, poly, leaveOut);
        await query(
          `INSERT INTO course_surfaces (course_id, hole, kind, idx, geo_polygon, bounds, area_m2, zoom, score, healthy_pct,
             stressed_pct, distressed_pct, worn_pct, overlay_png, preview_jpg)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [c.id, n, kind, idx, JSON.stringify(poly), JSON.stringify(r.bounds), r.areaM2, r.zoom, r.score, r.healthyPct,
            r.stressedPct, r.distressedPct, r.wornPct, r.overlay, r.preview]
        );
      } catch (err) {
        console.error(`Course ${c.id} hole ${n} ${kind} skipped:`, err.message);
        await query(
          `INSERT INTO course_surfaces (course_id, hole, kind, idx, geo_polygon, error) VALUES ($1, $2, $3, $4, $5, $6)`,
          [c.id, n, kind, idx, JSON.stringify(poly), err.expose ? err.message : 'No usable photo for this surface']
        );
      }
    }

    // The photo date once per course, from the middle of the first hole measured
    if (!c.summary?.photoDate) {
      const p = hole.green || hole.fairways[0] || hole.tees[0];
      const taken = await photoDate(p[0][0], p[0][1]);
      if (taken) {
        await query(
          `UPDATE courses SET summary = COALESCE(summary, '{}'::jsonb) || jsonb_build_object('photoDate', $1::text, 'photoResolutionM', $2::numeric) WHERE id = $3`,
          [taken.date, taken.resolutionM || null, c.id]
        );
      }
    }
    await query('UPDATE courses SET analysed_at = NOW() WHERE id = $1', [c.id]);
    const summary = await refreshSummary(c.id);
    const surfaces = (await loadCourse(c.id)).surfaces.filter((s) => s.hole === n);
    res.json({ hole: summary.holes.find((h) => h.n === n), summary, surfaces });
  })
);

export default router;
