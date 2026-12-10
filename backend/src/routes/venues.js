// oramara/backend/src/routes/venues.js
// The venue directory in Turf analysis: search saved golf courses, GAA, soccer and rugby clubs,
// see one on the map and turn it into a lead so it can be analysed.
import { Router } from 'express';
import { query } from '../db.js';
import { wrap, badRequest } from './wrap.js';
import { COUNTIES } from '../services/constants.js';
import { VENUE_TYPES, OSM_CREDIT } from '../services/venueDirectory.js';

const router = Router();

// Irish names are often typed without the fada, so searches ignore them
const PLAIN = (sql) => `translate(lower(${sql}), 'áéíóúÁÉÍÓÚ', 'aeiouaeiou')`;
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Lead already made from this venue, if any
const LEAD_JOIN = `LEFT JOIN LATERAL (
    SELECT l.id, l.status FROM leads l WHERE l.osm_id = ANY(v.osm_ids) ORDER BY l.id LIMIT 1
  ) lead ON true`;

// Counties loaded so far, with counts and the date of the map data
router.get(
  '/summary',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT county, osm_date, counts, imported_at FROM venue_imports ORDER BY county');
    res.json({ counties: rows, credit: OSM_CREDIT, all: COUNTIES });
  })
);

router.get(
  '/',
  wrap(async (req, res) => {
    const { q, type, county } = req.query;
    const where = [];
    const params = [];
    if (type) {
      if (!VENUE_TYPES.includes(type)) throw badRequest('Unknown venue type');
      where.push(`v.type = $${params.push(type)}`);
    }
    if (county) where.push(`v.county = $${params.push(county)}`);
    if (q && String(q).trim()) {
      // Every word has to match the name, another name or the address
      for (const word of plain(String(q)).split(/\s+/).filter(Boolean).slice(0, 6)) {
        where.push(`${PLAIN(`v.name || ' ' || COALESCE(v.info->>'other_names', '') || ' ' || COALESCE(v.info->>'address', '') || ' ' || COALESCE(v.info->>'name_ga', '')`)} LIKE $${params.push(`%${word}%`)}`);
      }
    }
    const { rows } = await query(
      `SELECT v.id, v.osm_id, v.type, v.name, v.county, v.lat, v.lon, v.area_m2,
              cardinality(v.pitch_ids) AS pitch_count, v.outline IS NOT NULL AS has_outline,
              jsonb_strip_nulls(jsonb_build_object(
                'address', v.info->'address', 'other_names', v.info->'other_names', 'name_ga', v.info->'name_ga',
                'holes_mapped', v.info->'holes_mapped', 'greens_mapped', v.info->'greens_mapped',
                'course_kind', v.info->'course_kind')) AS info,
              lead.id AS lead_id, lead.status AS lead_status
       FROM venues v ${LEAD_JOIN}
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY v.name
       LIMIT 6000`,
      params
    );
    res.json(rows);
  })
);

router.get(
  '/:id',
  wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT v.*, lead.id AS lead_id, lead.status AS lead_status FROM venues v ${LEAD_JOIN} WHERE v.id = $1`,
      [Number(req.params.id) || 0]
    );
    const venue = rows[0];
    if (!venue) return res.status(404).json({ error: 'Venue not found' });
    const { rows: pitches } = await query(
      'SELECT osm_id, sport, name, surface, area_m2, coords FROM venue_pitches WHERE osm_id = ANY($1) ORDER BY area_m2 DESC',
      [venue.pitch_ids]
    );
    res.json({ ...venue, pitches, credit: OSM_CREDIT });
  })
);

// Makes a lead from the venue (or finds the one already made) so the analysis pages can open it
router.post(
  '/:id/lead',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM venues WHERE id = $1', [Number(req.params.id) || 0]);
    const v = rows[0];
    if (!v) return res.status(404).json({ error: 'Venue not found' });

    const found = await query('SELECT * FROM leads WHERE osm_id = ANY($1) ORDER BY id LIMIT 1', [v.osm_ids]);
    if (found.rows[0]) return res.json({ lead: found.rows[0], created: false });

    const i = v.info || {};
    const made = await query(
      `INSERT INTO leads (name, type, county, address, lat, lon, website, phone, email, source, osm_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'osm', $10)
       ON CONFLICT (osm_id) DO UPDATE SET osm_id = EXCLUDED.osm_id
       RETURNING *`,
      [
        v.name, v.type, v.county, [i.address, i.postcode].filter(Boolean).join(', ') || null,
        v.lat, v.lon, i.website || null, i.phone || null, i.email || null, v.osm_id
      ]
    );
    res.status(201).json({ lead: made.rows[0], created: true });
  })
);

export default router;
