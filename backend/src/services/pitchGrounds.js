// oramara/backend/src/services/pitchGrounds.js
// The club grounds around an analysed pitch (the ground's outline and the other pitches on it), from the saved
// venue directory or OpenStreetMap, for the zoomed in rain, ground and air maps on the month view.
// Saved in area_grids so each pitch asks the map servers at most once a month. A failed or empty search is
// saved for a day so a busy server is not asked again on every click.

import { query } from '../db.js';
import { groundsAround } from './overpass.js';

const KEEP_DAYS = 30;
const RETRY_HOURS = 24;

export async function pitchGrounds(outline) {
  if (!outline?.length || outline.length < 3) return null;
  const lat = outline.reduce((s, p) => s + Number(p[0]), 0) / outline.length;
  const lon = outline.reduce((s, p) => s + Number(p[1]), 0) / outline.length;
  const key = `grounds:${lat.toFixed(4)},${lon.toFixed(4)}`;

  const r = (await query('SELECT data, fetched_at FROM area_grids WHERE key = $1', [key])).rows[0];
  if (r) {
    const ageHours = (Date.now() - new Date(r.fetched_at).getTime()) / 3600000;
    const found = r.data?.grounds || r.data?.pitches?.length;
    if (ageHours < (found ? KEEP_DAYS * 24 : RETRY_HOURS)) return r.data;
  }

  let data;
  try {
    data = await groundsAround(outline);
  } catch (err) {
    console.error('Grounds lookup skipped:', err.message);
    data = null;
  }
  if (!data) return r?.data || { grounds: null, pitches: [], source: null };

  await query(
    `INSERT INTO area_grids (key, data, fetched_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = NOW()`,
    [key, JSON.stringify(data)]
  );
  return data;
}
