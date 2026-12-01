// oramara/backend/src/services/weather.js
// Rain and temperature for a pitch, month by month, from NASA POWER (public domain, free for commercial use, no key).
// Readings are saved per area of about 10 km and per month, so every club in the same area shares one fetch and a
// finished month is never fetched again. The month still running is fetched at most once every 12 hours.
// A daily ceiling on outside calls means nobody can run up traffic to NASA through us, whatever they try.

import { query } from '../db.js';
import { trackUsage } from '../usage.js';

const POWER_URL = 'https://power.larc.nasa.gov/api/temporal/daily/point';
const TIMEOUT_MS = 8000;
const REFRESH_HOURS = 12;
const DAILY_CALLS = Number(process.env.WEATHER_DAILY_CALLS) || 300;

let today = '';
let callsToday = 0;

// About 10 km squares: close enough for monthly rain, and neighbours share the cache
const keyOf = (v) => Math.round(Number(v) * 10) / 10;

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

// One call covers every month asked for: daily values from the first day of the first month to yesterday
async function fetchDaily(lat, lon, first) {
  const start = `${first.replace('-', '')}01`;
  const end = new Date(Date.now() - 86400000).toISOString().slice(0, 10).replaceAll('-', '');
  const params = new URLSearchParams({
    parameters: 'PRECTOTCORR,T2M',
    community: 'AG',
    latitude: String(lat),
    longitude: String(lon),
    start,
    end,
    format: 'JSON'
  });
  const res = await fetch(`${POWER_URL}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  trackUsage({ provider: 'nasa_power', operation: 'daily_weather', units: 1, unitName: 'call', costUsd: 0 });
  if (!res.ok) throw new Error(`NASA POWER answered ${res.status}`);
  const json = await res.json();
  const p = json.properties?.parameter || {};
  return { rain: p.PRECTOTCORR || {}, temp: p.T2M || {} };
}

// Add the days up into months. Days NASA has not filled in yet (-999) are left out and counted.
function toMonths(daily, months) {
  return months.map((ym) => {
    const prefix = ym.replace('-', '');
    let rain = 0;
    let tempSum = 0;
    let days = 0;
    for (const [day, mm] of Object.entries(daily.rain)) {
      if (!day.startsWith(prefix)) continue;
      const t = daily.temp[day];
      if (mm < -900 || t === undefined || t < -900) continue;
      rain += mm;
      tempSum += t;
      days += 1;
    }
    return {
      month: ym,
      rainMm: days ? Math.round(rain) : null,
      tempC: days ? Math.round((tempSum / days) * 10) / 10 : null,
      days,
      complete: days === daysIn(ym)
    };
  });
}

// Rain and temperature for these months (YYYY-MM) at this point. Never throws: a month it cannot get comes back empty.
export async function weatherFor(lat, lon, months) {
  // NASA has nothing for a month until its first day has passed, and asking anyway is refused, so stop at yesterday
  const lastDay = new Date(Date.now() - 86400000).toISOString().slice(0, 7);
  const want = [...new Set(months)].filter((m) => /^\d{4}-\d{2}$/.test(m) && m <= lastDay).sort().slice(-12);
  if (!want.length || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const latKey = keyOf(lat);
  const lonKey = keyOf(lon);

  const saved = (
    await query(
      `SELECT month, rain_mm, temp_c, days, complete, fetched_at FROM weather_months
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
      const fresh = toMonths(await fetchDaily(latKey, lonKey, stale[0]), stale);
      for (const f of fresh) {
        if (f.days === 0) continue;
        await query(
          `INSERT INTO weather_months (lat_key, lon_key, month, rain_mm, temp_c, days, complete, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (lat_key, lon_key, month) DO UPDATE SET rain_mm = $4, temp_c = $5, days = $6, complete = $7, fetched_at = NOW()`,
          [latKey, lonKey, f.month, f.rainMm, f.tempC, f.days, f.complete]
        );
        byMonth.set(f.month, { month: f.month, rain_mm: f.rainMm, temp_c: f.tempC, days: f.days, complete: f.complete });
      }
    } catch (err) {
      console.error('Weather fetch failed:', err.message);
    }
  }

  return want.map((m) => {
    const r = byMonth.get(m);
    return r
      ? { month: m, rainMm: r.rain_mm === null ? null : Number(r.rain_mm), tempC: r.temp_c === null ? null : Number(r.temp_c), days: r.days, complete: r.complete }
      : { month: m, rainMm: null, tempC: null, days: 0, complete: false };
  });
}
