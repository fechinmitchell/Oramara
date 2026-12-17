// oramara/backend/src/services/airQuality.js
// The air near a pitch, month by month, from the Copernicus CAMS European air quality model (about 10 km squares,
// read through the Open-Meteo air quality service). Grass is hurt by a few things in the air:
//   ozone in late spring and summer, measured as AOT40: the dose above 80 µg/m³ over daylight hours (EU vegetation
//     target 18,000 over May to July, long term aim 6,000, so roughly 6,000 and 2,000 a month),
//   nitrogen oxides from busy roads (EU level for protecting plants: 30 µg/m³ over a year),
//   sulphur dioxide (EU level for plants: 20 µg/m³), and
//   dust (PM10) that coats leaves near quarries, building sites and unsealed roads.
// Irish air is mostly clean, so this usually rules air out, which is useful too.
//
// Readings are saved by area of about 10 km and month like the weather: a finished month is never fetched again,
// the running month at most every 12 hours, and a daily ceiling stops anyone running up calls through us.
// Open-Meteo's free service is for non commercial use. Set OPEN_METEO_API_KEY for their paid service once
// FieldFalcon earns money, or AIR_QUALITY=off to switch the air readings off.

import { query } from '../db.js';
import { trackUsage } from '../usage.js';

const FREE_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const PAID_URL = 'https://customer-air-quality-api.open-meteo.com/v1/air-quality';
const TIMEOUT_MS = 15000;
const REFRESH_HOURS = 12;
const DAILY_CALLS = Number(process.env.AIR_DAILY_CALLS) || 200;
const O3_LINE = 80; // µg/m³, about 40 parts per billion

// Levels that start to matter for turf, per month
export const AIR_LEVELS = { aot40Raised: 2000, aot40High: 6000, no2: 30, so2: 20, pm10: 40 };

export const airEnabled = () => process.env.AIR_QUALITY !== 'off';

let today = '';
let callsToday = 0;

const keyOf = (v) => Math.round(Number(v) * 10) / 10;
const num = (v) => (v === null || v === undefined ? null : Number(v));
const round1 = (v) => Math.round(v * 10) / 10;

const daysIn = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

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

async function fetchHourly(lat, lon, first) {
  const key = process.env.OPEN_METEO_API_KEY;
  const end = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: 'nitrogen_dioxide,sulphur_dioxide,pm10,pm2_5,ozone',
    domains: 'cams_europe',
    timezone: 'GMT',
    start_date: `${first}-01`,
    end_date: end
  });
  if (key) params.set('apikey', key);
  const res = await fetch(`${key ? PAID_URL : FREE_URL}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  trackUsage({ provider: 'open_meteo', operation: 'air_quality', units: 1, unitName: 'call', costUsd: 0 });
  if (!res.ok) throw new Error(`Air quality service answered ${res.status}`);
  return (await res.json()).hourly || {};
}

// Hours into months: averages, and the ozone dose over daylight hours (8 am to 8 pm Irish summer time)
export function toMonths(h, months) {
  const time = h.time || [];
  return months.map((ym) => {
    const sum = { no2: 0, so2: 0, pm10: 0, pm25: 0, o3: 0 };
    const cnt = { no2: 0, so2: 0, pm10: 0, pm25: 0, o3: 0 };
    let aot40 = 0;
    let hours = 0;
    for (let i = 0; i < time.length; i++) {
      if (!time[i].startsWith(ym)) continue;
      const vals = { no2: h.nitrogen_dioxide?.[i], so2: h.sulphur_dioxide?.[i], pm10: h.pm10?.[i], pm25: h.pm2_5?.[i], o3: h.ozone?.[i] };
      let any = false;
      for (const [k, v] of Object.entries(vals)) {
        if (v === null || v === undefined) continue;
        sum[k] += v;
        cnt[k] += 1;
        any = true;
      }
      if (any) hours += 1;
      const hr = Number(time[i].slice(11, 13));
      if (vals.o3 !== null && vals.o3 !== undefined && hr >= 7 && hr < 19) aot40 += Math.max(0, vals.o3 - O3_LINE);
    }
    const avg = (k) => (cnt[k] ? round1(sum[k] / cnt[k]) : null);
    return {
      month: ym,
      no2: avg('no2'),
      so2: avg('so2'),
      pm10: avg('pm10'),
      pm25: avg('pm25'),
      o3: avg('o3'),
      aot40: cnt.o3 ? Math.round(aot40) : null,
      hours,
      complete: hours >= daysIn(ym) * 24 - 1
    };
  });
}

// What stands out in a month, if anything, for the report to name
export function airFlags(m) {
  if (!m || !m.hours) return [];
  const out = [];
  if (m.aot40 >= AIR_LEVELS.aot40High) out.push({ kind: 'ozone', level: 'high' });
  else if (m.aot40 >= AIR_LEVELS.aot40Raised) out.push({ kind: 'ozone', level: 'raised' });
  if (m.no2 >= AIR_LEVELS.no2) out.push({ kind: 'no2', level: 'raised' });
  if (m.so2 >= AIR_LEVELS.so2) out.push({ kind: 'so2', level: 'raised' });
  if (m.pm10 >= AIR_LEVELS.pm10) out.push({ kind: 'dust', level: 'raised' });
  return out;
}

// Air readings for these months (YYYY-MM) at this point. Never throws: a month it cannot get comes back empty.
export async function airFor(lat, lon, months) {
  if (!airEnabled()) return [];
  const lastDay = new Date(Date.now() - 86400000).toISOString().slice(0, 7);
  const want = [...new Set(months)].filter((m) => /^\d{4}-\d{2}$/.test(m) && m <= lastDay).sort().slice(-12);
  if (!want.length || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const latKey = keyOf(lat);
  const lonKey = keyOf(lon);

  const saved = (
    await query(
      `SELECT month, no2, so2, pm10, pm25, o3, aot40, hours, complete, fetched_at FROM air_months
       WHERE lat_key = $1 AND lon_key = $2 AND month = ANY($3)`,
      [latKey, lonKey, want]
    )
  ).rows;
  const byMonth = new Map(saved.map((r) => [r.month, r]));
  const stale = want.filter((m) => {
    const r = byMonth.get(m);
    if (!r) return true;
    if (r.complete) return false;
    return Date.now() - new Date(r.fetched_at).getTime() > REFRESH_HOURS * 3600000;
  });

  if (stale.length && callAllowed()) {
    try {
      const fresh = toMonths(await fetchHourly(latKey, lonKey, stale[0]), stale);
      for (const f of fresh) {
        if (!f.hours) continue;
        await query(
          `INSERT INTO air_months (lat_key, lon_key, month, no2, so2, pm10, pm25, o3, aot40, hours, complete, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
           ON CONFLICT (lat_key, lon_key, month) DO UPDATE SET no2 = $4, so2 = $5, pm10 = $6, pm25 = $7, o3 = $8,
             aot40 = $9, hours = $10, complete = $11, fetched_at = NOW()`,
          [latKey, lonKey, f.month, f.no2, f.so2, f.pm10, f.pm25, f.o3, f.aot40, f.hours, f.complete]
        );
        byMonth.set(f.month, f);
      }
    } catch (err) {
      console.error('Air quality fetch failed:', err.message);
    }
  }

  return want.map((m) => {
    const r = byMonth.get(m);
    if (!r) return { month: m, hours: 0, flags: [] };
    const out = {
      month: m,
      no2: num(r.no2),
      so2: num(r.so2),
      pm10: num(r.pm10),
      pm25: num(r.pm25),
      o3: num(r.o3),
      aot40: num(r.aot40),
      hours: r.hours,
      complete: r.complete
    };
    return { ...out, flags: airFlags(out) };
  });
}
