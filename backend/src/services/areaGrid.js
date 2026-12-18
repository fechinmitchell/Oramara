// oramara/backend/src/services/areaGrid.js
// Rain, ground wetness and air over the wider area around a pitch, for the area maps on the month view.
// Rain and ground wetness come from the NASA POWER regional grid (squares of 0.5° by 0.625°, about 55 by 42 km
// in Ireland) over a box of about 280 by 200 km, with the usual rain for each square from 2001 to 2025.
// Air comes from the Copernicus CAMS European model through Open-Meteo, on squares of 0.1° (about 11 by 7 km)
// over a box of about 55 by 47 km, and lands in the same air_months table the pitch's own air reading uses.
// Everything is saved: a box is fetched at most once a day for rain and ground, and a finished month of air is
// never fetched again. The same daily ceilings as the pitch readings keep outside traffic in check.

import { query } from '../db.js';
import { trackUsage } from '../usage.js';
import { airEnabled, airFlags, toMonths } from './airQuality.js';

const POWER_DAILY = 'https://power.larc.nasa.gov/api/temporal/daily/regional';
const POWER_CLIMATE = 'https://power.larc.nasa.gov/api/temporal/climatology/regional';
const AIR_FREE = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const AIR_PAID = 'https://customer-air-quality-api.open-meteo.com/v1/air-quality';
const TIMEOUT_MS = 30000;
const DAILY_CALLS = Number(process.env.AREA_DAILY_CALLS) || 120;
const MONTH_KEYS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// The NASA grid: centres every 0.5° of latitude and 0.625° of longitude
const POWER_CELL = { lat: 0.5, lon: 0.625 };
const AIR_CELL = 0.1;
const AIR_ROWS = 2; // 2 squares each side of the pitch north and south
const AIR_COLS = 3; // 3 each side east and west

let today = '';
let callsToday = 0;
function callAllowed() {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== today) {
    today = d;
    callsToday = 0;
  }
  if (callsToday >= DAILY_CALLS) return false;
  callsToday += 1;
  return true;
}

const round = (v, step) => Math.round(v / step) * step;
const fix = (v) => Math.round(v * 1000) / 1000;
const daysIn = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

async function saved(key, maxAgeHours) {
  const r = (await query('SELECT data, fetched_at FROM area_grids WHERE key = $1', [key])).rows[0];
  if (!r) return null;
  if (maxAgeHours && Date.now() - new Date(r.fetched_at).getTime() > maxAgeHours * 3600000) return { stale: true, data: r.data };
  return { data: r.data };
}

async function save(key, data) {
  await query(
    `INSERT INTO area_grids (key, data, fetched_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = NOW()`,
    [key, JSON.stringify(data)]
  );
}

// Box of 3° by 3° with the pitch near the middle, snapped to half degrees so nearby clubs share it
function powerBox(lat, lon) {
  const latMin = Math.round(lat * 2) / 2 - 1.5;
  const lonMin = Math.round(lon * 2) / 2 - 1.5;
  return { latMin, latMax: latMin + 3, lonMin, lonMax: lonMin + 3 };
}

async function powerRegional(url, parameter, box, extra = {}) {
  const params = new URLSearchParams({
    parameters: parameter,
    community: 'AG',
    'latitude-min': String(box.latMin),
    'latitude-max': String(box.latMax),
    'longitude-min': String(box.lonMin),
    'longitude-max': String(box.lonMax),
    format: 'JSON',
    ...extra
  });
  const res = await fetch(`${url}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  trackUsage({ provider: 'nasa_power', operation: 'area_grid', units: 1, unitName: 'call', costUsd: 0 });
  if (!res.ok) throw new Error(`NASA POWER answered ${res.status}`);
  const json = await res.json();
  return (json.features || []).map((f) => ({
    lon: fix(f.geometry.coordinates[0]),
    lat: fix(f.geometry.coordinates[1]),
    values: f.properties?.parameter?.[parameter] || {}
  }));
}

// Daily values for the last 12 months (the API takes at most 366 days) for one NASA parameter over the box, refreshed once a day
async function powerDaily(parameter, box) {
  const key = `power:${parameter}:${box.latMin}:${box.lonMin}`;
  const have = await saved(key, 24);
  if (have && !have.stale) return have.data;
  if (!callAllowed()) return have?.data || null;
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)).toISOString().slice(0, 10).replaceAll('-', '');
  const end = new Date(Date.now() - 86400000).toISOString().slice(0, 10).replaceAll('-', '');
  try {
    const data = await powerRegional(POWER_DAILY, parameter, box, { start, end });
    await save(key, data);
    return data;
  } catch (err) {
    console.error('Area grid fetch failed:', err.message);
    return have?.data || null;
  }
}

// The usual rain for each square and calendar month, 2001 to 2025. Fetched once per box.
async function powerClimate(box) {
  const key = `power:climate:PRECTOTCORR:${box.latMin}:${box.lonMin}`;
  const have = await saved(key, 0);
  if (have) return have.data;
  if (!callAllowed()) return null;
  try {
    const data = await powerRegional(POWER_CLIMATE, 'PRECTOTCORR', box);
    await save(key, data);
    return data;
  } catch (err) {
    console.error('Area climate fetch failed:', err.message);
    return null;
  }
}

// One month out of the daily values: rain added up, ground wetness averaged. Unfilled days (-999) left out.
function monthOf(values, ym, how) {
  const prefix = ym.replace('-', '');
  let sum = 0;
  let n = 0;
  for (const [day, v] of Object.entries(values)) {
    if (!day.startsWith(prefix) || v === null || v < -900) continue;
    sum += v;
    n += 1;
  }
  if (!n) return null;
  return { value: how === 'sum' ? sum : sum / n, days: n };
}

async function rainAndGround(lat, lon, month) {
  const box = powerBox(lat, lon);
  const [rain, root, climate] = await Promise.all([powerDaily('PRECTOTCORR', box), powerDaily('GWETROOT', box), powerClimate(box)]);
  const usualByCell = new Map((climate || []).map((c) => [`${c.lat},${c.lon}`, c.values]));
  const mKey = MONTH_KEYS[Number(month.slice(5)) - 1];

  const rainCells = (rain || [])
    .map((c) => {
      const m = monthOf(c.values, month, 'sum');
      if (!m) return null;
      const perDay = usualByCell.get(`${c.lat},${c.lon}`)?.[mKey];
      return {
        lat: c.lat,
        lon: c.lon,
        mm: Math.round(m.value),
        usualMm: perDay > 0 ? Math.round(perDay * m.days) : null,
        days: m.days,
        complete: m.days >= daysIn(month)
      };
    })
    .filter(Boolean);
  const soilCells = (root || [])
    .map((c) => {
      const m = monthOf(c.values, month, 'mean');
      return m ? { lat: c.lat, lon: c.lon, wet: Math.round(m.value * 100) / 100 } : null;
    })
    .filter(Boolean);

  return {
    rain: rainCells.length ? { cell: POWER_CELL, cells: rainCells } : null,
    soil: soilCells.length ? { cell: POWER_CELL, cells: soilCells } : null
  };
}

// Air on the 0.1° squares around the pitch for one month. Squares already saved are not fetched again.
async function airGrid(lat, lon, month) {
  if (!airEnabled()) return null;
  const lastDay = new Date(Date.now() - 86400000).toISOString().slice(0, 7);
  if (month > lastDay) return null;
  const cLat = round(lat, AIR_CELL);
  const cLon = round(lon, AIR_CELL);
  const points = [];
  for (let r = -AIR_ROWS; r <= AIR_ROWS; r++) {
    for (let c = -AIR_COLS; c <= AIR_COLS; c++) points.push({ lat: fix(cLat + r * AIR_CELL), lon: fix(cLon + c * AIR_CELL) });
  }

  const rows = (
    await query(
      `SELECT lat_key, lon_key, no2, so2, pm10, o3, aot40, hours, complete, fetched_at FROM air_months
       WHERE month = $1 AND lat_key = ANY($2) AND lon_key = ANY($3)`,
      [month, [...new Set(points.map((p) => p.lat))], [...new Set(points.map((p) => p.lon))]]
    )
  ).rows;
  const have = new Map(rows.map((r) => [`${Number(r.lat_key)},${Number(r.lon_key)}`, r]));
  const missing = points.filter((p) => {
    const r = have.get(`${p.lat},${p.lon}`);
    return !r || (!r.complete && Date.now() - new Date(r.fetched_at).getTime() > 12 * 3600000);
  });

  if (missing.length && callAllowed()) {
    try {
      const key = process.env.OPEN_METEO_API_KEY;
      const end = month === lastDay ? new Date(Date.now() - 86400000).toISOString().slice(0, 10) : `${month}-${String(daysIn(month)).padStart(2, '0')}`;
      const params = new URLSearchParams({
        latitude: missing.map((p) => p.lat).join(','),
        longitude: missing.map((p) => p.lon).join(','),
        hourly: 'nitrogen_dioxide,sulphur_dioxide,pm10,pm2_5,ozone',
        domains: 'cams_europe',
        timezone: 'GMT',
        start_date: `${month}-01`,
        end_date: end
      });
      if (key) params.set('apikey', key);
      const res = await fetch(`${key ? AIR_PAID : AIR_FREE}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      trackUsage({ provider: 'open_meteo', operation: 'air_area', units: missing.length, unitName: 'location', costUsd: 0 });
      if (!res.ok) throw new Error(`Air quality service answered ${res.status}`);
      const json = await res.json();
      const list = Array.isArray(json) ? json : [json];
      for (let i = 0; i < list.length && i < missing.length; i++) {
        const [f] = toMonths(list[i].hourly || {}, [month]);
        if (!f?.hours) continue;
        const p = missing[i];
        await query(
          `INSERT INTO air_months (lat_key, lon_key, month, no2, so2, pm10, pm25, o3, aot40, hours, complete, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           ON CONFLICT (lat_key, lon_key, month) DO UPDATE SET no2 = $4, so2 = $5, pm10 = $6, pm25 = $7, o3 = $8,
             aot40 = $9, hours = $10, complete = $11, fetched_at = NOW()`,
          [p.lat, p.lon, month, f.no2, f.so2, f.pm10, f.pm25, f.o3, f.aot40, f.hours, f.complete]
        );
        have.set(`${p.lat},${p.lon}`, { ...f, lat_key: p.lat, lon_key: p.lon });
      }
    } catch (err) {
      console.error('Air area fetch failed:', err.message);
    }
  }

  const cells = points
    .map((p) => {
      const r = have.get(`${p.lat},${p.lon}`);
      if (!r || !Number(r.hours)) return null;
      const m = {
        no2: r.no2 == null ? null : Number(r.no2),
        so2: r.so2 == null ? null : Number(r.so2),
        pm10: r.pm10 == null ? null : Number(r.pm10),
        aot40: r.aot40 == null ? null : Number(r.aot40),
        hours: Number(r.hours)
      };
      return { lat: p.lat, lon: p.lon, ...m, flags: airFlags(m) };
    })
    .filter(Boolean);
  return cells.length ? { cell: { lat: AIR_CELL, lon: AIR_CELL }, cells } : null;
}

// Everything for one month around one pitch. Each part is a bonus: if one source is down the rest still shows.
export async function areaFor(lat, lon, month) {
  const [rs, air] = await Promise.all([
    rainAndGround(lat, lon, month).catch((err) => {
      console.error('Area rain failed:', err.message);
      return { rain: null, soil: null };
    }),
    airGrid(lat, lon, month).catch((err) => {
      console.error('Area air failed:', err.message);
      return null;
    })
  ]);
  return { month, rain: rs.rain, soil: rs.soil, air, sources: { rain: 'NASA POWER', soil: 'NASA POWER', air: 'Copernicus CAMS' } };
}
