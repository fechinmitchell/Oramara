// oramara/backend/src/services/pitchNormal.js
// Each pitch's own normal. A sandy links and a heavy GAA pitch read differently from space even when both are
// healthy, so one fixed scale is unfair. Instead every month is compared with the same calendar month in the
// pitch's other years: up to six Decembers for a December, and so on.
//
// Where the years come from: the last two years are read for every analysis anyway (satellite_months). The four
// years before that are read once, in the background, with fewer views a month (satellite_history). Only one
// pitch's history is read at a time, so Render never gets swamped and the free satellite archive is treated gently.

import { query } from '../db.js';
import { HISTORY_YEARS, historyMonthsList, readMonths, sentinelEnabled } from './sentinel.js';

const HISTORY_VIEWS = 3; // clearest views read per older month
const MIN_YEARS = 2; // other years needed before a month has a normal
const CLEAR_ENOUGH = 0.6; // as in shapeMonth: a month must see this much of the pitch
const MIN_SPREAD = 0.02; // the normal is never treated as tighter than this, so one steady pitch is not flagged for noise
const BELOW = 1.5; // spreads below the normal that count as below
const WELL_BELOW = 2.5;

const queue = [];
const queued = new Set();
let running = false;

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};
const round3 = (v) => (v === null || v === undefined ? null : Math.round(v * 1000) / 1000);
const num = (v) => (v === null || v === undefined ? null : Number(v));

async function readHistory(analysisId, geo) {
  const have = new Set(
    (await query('SELECT month FROM satellite_history WHERE analysis_id = $1', [analysisId])).rows.map((r) => r.month)
  );
  const todo = historyMonthsList().filter((m) => !have.has(m));
  if (!todo.length) return;
  await readMonths(geo, todo, {
    maxViews: HISTORY_VIEWS,
    at: 2,
    // Saved as each month comes in, so the normal fills in while the rest is still being read.
    // A month the archive failed on is left out and tried again next time; a cloudy month is saved as empty.
    onMonth: async (m) => {
      if (m.failed) return;
      await query(
        `INSERT INTO satellite_history (analysis_id, month, ndvi, coverage, strong_pct, moderate_pct, thin_pct, views)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (analysis_id, month) DO UPDATE SET ndvi = EXCLUDED.ndvi, coverage = EXCLUDED.coverage,
           strong_pct = EXCLUDED.strong_pct, moderate_pct = EXCLUDED.moderate_pct, thin_pct = EXCLUDED.thin_pct,
           views = EXCLUDED.views, fetched_at = NOW()`,
        [analysisId, m.month, m.ndvi, m.coverage || 0, m.strongPct ?? null, m.moderatePct ?? null, m.thinPct ?? null, m.views ?? 0]
      );
    }
  });
}

async function work() {
  if (running) return;
  running = true;
  while (queue.length) {
    const { analysisId, geo } = queue.shift();
    try {
      await readHistory(analysisId, geo);
    } catch (err) {
      console.error(`Pitch history for analysis ${analysisId} stopped:`, err.message);
    }
    queued.delete(analysisId);
  }
  running = false;
}

// Starts reading the older years for a pitch if that has not been done. Returns straight away.
export function ensureHistory(analysisId, geo) {
  if (!sentinelEnabled() || !geo?.length || queued.has(analysisId)) return;
  queued.add(analysisId);
  queue.push({ analysisId, geo });
  work();
}

// Every month of the pitch compared with its own normal for that time of year.
// status: 'ready' when the older years are in, 'working' while they are read, 'off' when there is nothing to read.
export async function pitchNormals(analysisId, geo) {
  const recent = (
    await query('SELECT month, ndvi, coverage, thin_pct FROM satellite_months WHERE analysis_id = $1', [analysisId])
  ).rows;
  const older = (
    await query('SELECT month, ndvi, coverage, thin_pct FROM satellite_history WHERE analysis_id = $1', [analysisId])
  ).rows;
  const expected = HISTORY_YEARS * 12;
  if (older.length < expected) ensureHistory(analysisId, geo);
  const status = !sentinelEnabled() || !geo?.length ? 'off' : older.length >= expected || !queued.has(analysisId) ? 'ready' : 'working';

  const clear = [...recent, ...older]
    .map((r) => ({ month: r.month, ndvi: num(r.ndvi), thin: num(r.thin_pct), coverage: Number(r.coverage) }))
    .filter((r) => r.ndvi !== null && r.coverage >= CLEAR_ENOUGH);
  const byCal = new Map();
  for (const r of clear) {
    const cal = r.month.slice(5);
    if (!byCal.has(cal)) byCal.set(cal, []);
    byCal.get(cal).push(r);
  }

  const months = recent
    .map((r) => ({ month: r.month, ndvi: num(r.ndvi), thin: num(r.thin_pct), coverage: Number(r.coverage) }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((r) => {
      const others = (byCal.get(r.month.slice(5)) || []).filter((x) => x.month.slice(0, 4) !== r.month.slice(0, 4));
      const years = others.length;
      if (years < MIN_YEARS) return { month: r.month, years, normalNdvi: null, diff: null, flag: null };
      const vals = others.map((x) => x.ndvi);
      const normal = median(vals);
      // Typical distance from the normal, scaled to match a standard deviation
      const spread = Math.max(MIN_SPREAD, 1.4826 * median(vals.map((v) => Math.abs(v - normal))));
      const thins = others.map((x) => x.thin).filter((x) => x !== null);
      const normalThin = thins.length ? Math.round(median(thins) * 10) / 10 : null;
      if (r.ndvi === null || r.coverage < CLEAR_ENOUGH) {
        return { month: r.month, years, normalNdvi: round3(normal), normalThin, diff: null, flag: null };
      }
      const diff = r.ndvi - normal;
      const z = diff / spread;
      const flag = z <= -WELL_BELOW ? 'well_below' : z <= -BELOW ? 'below' : z >= BELOW ? 'above' : 'normal';
      return {
        month: r.month,
        years,
        firstYear: Math.min(...others.map((x) => Number(x.month.slice(0, 4)))),
        normalNdvi: round3(normal),
        normalThin,
        thinPct: r.thin,
        diff: round3(diff),
        z: Math.round(z * 10) / 10,
        flag
      };
    });
  return { status, months };
}
