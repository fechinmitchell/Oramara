// oramara/backend/src/services/venueDirectory.js
// The venue directory: golf courses, GAA, soccer and rugby clubs from OpenStreetMap, one county at a time.
// Each county is a JSON file in src/data/venues made by scripts/venues/build_county.py. On start the server
// loads any file that is new or has changed into Postgres, so moving to another database only needs a restart.
// The saved pitch outlines also let Auto find a pitch without asking the busy public map servers.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, query } from '../db.js';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'venues');

export const VENUE_TYPES = ['golf', 'gaa', 'soccer', 'rugby'];
export const OSM_CREDIT = '© OpenStreetMap contributors, ODbL';

// ---------- Loading the county files ----------

export async function loadVenueFiles() {
  let files = [];
  try {
    files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
  const done = [];
  for (const file of files) {
    const text = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
    const hash = crypto.createHash('sha1').update(text).digest('hex');
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      console.error(`Venue file ${file} is not valid JSON, skipped:`, err.message);
      continue;
    }
    const { rows } = await query('SELECT file_hash FROM venue_imports WHERE county = $1', [data.county]);
    if (rows[0]?.file_hash === hash) continue;
    await loadCounty(data, hash);
    done.push(data.county);
    console.log(`Venue directory: loaded County ${data.county} (${describeCounts(data.counts)})`);
  }
  return done;
}

async function loadCounty(data, hash) {
  const { county, venues = [], pitches = [] } = data;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO venues (osm_id, osm_ids, type, name, county, lat, lon, outline, area_m2, pitch_ids, info, updated_at)
       SELECT v->>'osm_id',
              ARRAY(SELECT jsonb_array_elements_text(COALESCE(v->'osm_ids', '[]'))),
              v->>'type', v->>'name', $2, (v->>'lat')::float8, (v->>'lon')::float8,
              NULLIF(v->'outline', 'null'::jsonb), (v->>'area_m2')::int,
              ARRAY(SELECT jsonb_array_elements_text(COALESCE(v->'pitches', '[]'))),
              COALESCE(v->'info', '{}'), NOW()
       FROM jsonb_array_elements($1::jsonb) v
       ON CONFLICT (osm_id) DO UPDATE SET
         osm_ids = EXCLUDED.osm_ids, type = EXCLUDED.type, name = EXCLUDED.name, county = EXCLUDED.county,
         lat = EXCLUDED.lat, lon = EXCLUDED.lon, outline = EXCLUDED.outline, area_m2 = EXCLUDED.area_m2,
         pitch_ids = EXCLUDED.pitch_ids, info = EXCLUDED.info, updated_at = NOW()`,
      [JSON.stringify(venues), county]
    );
    await client.query('DELETE FROM venues WHERE county = $1 AND NOT (osm_id = ANY($2))', [county, venues.map((v) => v.osm_id)]);

    await client.query(
      `INSERT INTO venue_pitches (osm_id, county, sport, name, surface, area_m2, lat, lon, coords)
       SELECT p->>'osm_id', $2, p->>'sport', p->>'name', p->>'surface', (p->>'area_m2')::int,
              (p->>'lat')::float8, (p->>'lon')::float8, p->'coords'
       FROM jsonb_array_elements($1::jsonb) p
       ON CONFLICT (osm_id) DO UPDATE SET
         county = EXCLUDED.county, sport = EXCLUDED.sport, name = EXCLUDED.name, surface = EXCLUDED.surface,
         area_m2 = EXCLUDED.area_m2, lat = EXCLUDED.lat, lon = EXCLUDED.lon, coords = EXCLUDED.coords`,
      [JSON.stringify(pitches), county]
    );
    await client.query('DELETE FROM venue_pitches WHERE county = $1 AND NOT (osm_id = ANY($2))', [county, pitches.map((p) => p.osm_id)]);

    await client.query(
      `INSERT INTO venue_imports (county, file_hash, osm_date, counts, source, imported_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (county) DO UPDATE SET file_hash = EXCLUDED.file_hash, osm_date = EXCLUDED.osm_date,
         counts = EXCLUDED.counts, source = EXCLUDED.source, imported_at = NOW()`,
      [county, hash, data.osm_date || null, JSON.stringify(data.counts || {}), data.source || null]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function describeCounts(c = {}) {
  return `${c.golf || 0} golf, ${c.gaa || 0} GAA, ${c.soccer || 0} soccer, ${c.rugby || 0} rugby, ${c.pitches || 0} pitches`;
}

export async function loadedCounties() {
  const { rows } = await query('SELECT county FROM venue_imports');
  return new Set(rows.map((r) => r.county));
}

// ---------- Nearby outlines for Auto and the pitch picker ----------

// Box around a point, for a quick indexed search before the exact distance check
function box(lat, lon, metres) {
  const dLat = metres / 111320;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  return [lat - dLat, lat + dLat, lon - dLon, lon + dLon];
}

function distanceM(a, b) {
  const k = Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * k);
}

// Pitches and grounds outlines saved near a point, shaped like Overpass answers so the same code reads them.
// Returns null when the point is not near any saved venue or pitch, so the caller asks the map servers instead.
// A golf course nearby also returns null: its greens are not saved here.
export async function localElements(lat, lon, metres = 450) {
  const [s, n, w, e] = box(lat, lon, metres + 300);
  const [pitches, venues] = await Promise.all([
    query('SELECT osm_id, sport, name, surface, lat, lon, coords FROM venue_pitches WHERE lat BETWEEN $1 AND $2 AND lon BETWEEN $3 AND $4', [s, n, w, e]),
    query('SELECT osm_id, type, name, lat, lon, outline FROM venues WHERE lat BETWEEN $1 AND $2 AND lon BETWEEN $3 AND $4', [s, n, w, e])
  ]);
  const near = (r) => distanceM([r.lat, r.lon], [lat, lon]) <= metres;
  if (venues.rows.some((v) => v.type === 'golf' && distanceM([v.lat, v.lon], [lat, lon]) < 1500)) return null;

  const elements = [];
  for (const p of pitches.rows.filter(near)) {
    const [type, id] = p.osm_id.split('/');
    const tags = { leisure: 'pitch' };
    if (p.sport) tags.sport = p.sport;
    if (p.name) tags.name = p.name;
    if (p.surface) tags.surface = p.surface;
    elements.push({ type, id: Number(id), tags, geometry: p.coords.map(([la, lo]) => ({ lat: la, lon: lo })) });
  }
  if (!elements.length) return null;

  for (const v of venues.rows.filter(near)) {
    const ring = v.outline?.[0];
    if (!ring || ring.length < 3) continue;
    const [type, id] = v.osm_id.split('/');
    elements.push({
      type, id: Number(id), tags: { leisure: 'sports_centre', name: v.name },
      geometry: ring.map(([la, lo]) => ({ lat: la, lon: lo }))
    });
  }
  return { elements, source: 'directory' };
}
