// oramara/backend/src/services/weather.js
// Rain, temperature and soil wetness for a pitch, month by month, from NASA POWER (public domain, free for commercial
// use, no key). Soil wetness runs from 0 (bone dry) to 1 (soaked), for the top few centimetres and the root zone.
// Each month also carries the usual for that calendar month in the area since 2001, so a report can say a month was
// drier or wetter than normal rather than give a bare number.
// Readings are saved per area of about 10 km and per month, so every club in the same area shares one fetch and a
// finished month is never fetched again. The month still running is fetched at most once every 12 hours.
// A daily ceiling on outside calls means nobody can run up traffic to NASA through us, whatever they try.

import { query } from '../db.js';
import { trackUsage } from '../usage.js';

const POWER_URL = 'https://power.larc.nasa.gov/api/temporal/daily/point';
const POWER_MONTHLY = 'https://power.larc.nasa.gov/api/temporal/monthly/point';
const NORMALS_FROM = 2001;
const NORMALS_REFRESH_DAYS = 365;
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
    parameters: 'PRECTOTCORR,T2M,GWETTOP,GWETROOT',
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
  return { rain: p.PRECTOTCORR || {}, temp: p.T2M || {}, top: p.GWETTOP || {}, root: p.GWETROOT || {} };
}

// Add the days up into months. Days NASA has not filled in yet (-999) are left out and counted.
function toMonths(daily, months) {
  return months.map((ym) => {
    const prefix = ym.replace('-', '');
    let rain = 0;
    let tempSum = 0;
    let days = 0;
    let topSum = 0;
    let rootSum = 0;
    let soilDays = 0;
    for (const [day, mm] of Object.entries(daily.rain)) {
      if (!day.startsWith(prefix)) continue;
      const t = daily.temp[day];
      if (mm < -900 || t === undefined || t < -900) continue;
      rain += mm;
      tempSum += t;
      days += 1;
      const top = daily.top?.[day];
      const root = daily.root?.[day];
      if (top > -900 && root > -900 && top !== undefined && root !== undefined) {
        topSum += top;
        rootSum += root;
        soilDays += 1;
      }
    }
    return {
      month: ym,
      rainMm: days ? Math.round(rain) : null,
      tempC: days ? Math.round((tempSum / days) * 10) / 10 : null,
      soilTop: soilDays ? Math.round((topSum / soilDays) * 100) / 100 : null,
      soilRoot: soilDays ? Math.round((rootSum / soilDays) * 100) / 100 : null,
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
      `SELECT month, rain_mm, temp_c, soil_top, soil_root, days, complete, fetched_at FROM weather_months
       WHERE lat_key = $1 AND lon_key = $2 AND month = ANY($3)`,
      [latKey, lonKey, want]
    )
  ).rows;
  const byMonth = new Map(saved.map((r) => [r.month, r]));
  const stale = want.filter((m) => {
    const r = byMonth.get(m);
    if (!r) return true;
    // Months saved before soil wetness was added are fetched once more to fill it in
    const old = Date.now() - new Date(r.fetched_at).getTime() > REFRESH_HOURS * 3600000;
    if (r.soil_root === null && r.days > 0) return old;
    if (r.complete) return false;
    return old;
  });

  if (stale.length && callAllowed()) {
    try {
      const fresh = toMonths(await fetchDaily(latKey, lonKey, stale[0]), stale);
      for (const f of fresh) {
        if (f.days === 0) continue;
        await query(
          `INSERT INTO weather_months (lat_key, lon_key, month, rain_mm, temp_c, soil_top, soil_root, days, complete, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
           ON CONFLICT (lat_key, lon_key, month) DO UPDATE SET rain_mm = $4, temp_c = $5, soil_top = $6, soil_root = $7,
             days = $8, complete = $9, fetched_at = NOW()`,
          [latKey, lonKey, f.month, f.rainMm, f.tempC, f.soilTop, f.soilRoot, f.days, f.complete]
        );
        byMonth.set(f.month, { month: f.month, rain_mm: f.rainMm, temp_c: f.tempC, soil_top: f.soilTop, soil_root: f.soilRoot, days: f.days, complete: f.complete });
      }
    } catch (err) {
      console.error('Weather fetch failed:', err.message);
    }
  }

  const normals = await normalsFor(latKey, lonKey);
  return want.map((m) => {
    const r = byMonth.get(m);
    const n = normals.get(Number(m.slice(5))) || {};
    const usual = { rainNormalMm: n.rainMm ?? null, tempNormalC: n.tempC ?? null, soilRootNormal: n.soilRoot ?? null, normalYears: n.years ?? 0 };
    return r
      ? {
          month: m,
          rainMm: num(r.rain_mm),
          tempC: num(r.temp_c),
          soilTop: num(r.soil_top),
          soilRoot: num(r.soil_root),
          days: r.days,
          complete: r.complete,
          ...usual
        }
      : { month: m, rainMm: null, tempC: null, soilTop: null, soilRoot: null, days: 0, complete: false, ...usual };
  });
}

const num = (v) => (v === null || v === undefined ? null : Number(v));

// The usual for each calendar month in this area since 2001: one call per area, kept for a year
async function normalsFor(latKey, lonKey) {
  const rows = (
    await query('SELECT cal_month, rain_mm, temp_c, soil_root, years, fetched_at FROM weather_normals WHERE lat_key = $1 AND lon_key = $2', [
      latKey,
      lonKey
    ])
  ).rows;
  const fresh = rows.length === 12 && rows.every((r) => Date.now() - new Date(r.fetched_at).getTime() < NORMALS_REFRESH_DAYS * 864e5);
  if (!fresh && callAllowed()) {
    try {
      const end = new Date().getUTCFullYear() - 1;
      const params = new URLSearchParams({
        parameters: 'PRECTOTCORR,T2M,GWETROOT',
        community: 'AG',
        latitude: String(latKey),
        longitude: String(lonKey),
        start: String(NORMALS_FROM),
        end: String(end),
        format: 'JSON'
      });
      const res = await fetch(`${POWER_MONTHLY}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS * 2) });
      trackUsage({ provider: 'nasa_power', operation: 'monthly_normals', units: 1, unitName: 'call', costUsd: 0 });
      if (!res.ok) throw new Error(`NASA POWER answered ${res.status}`);
      const p = (await res.json()).properties?.parameter || {};
      const fresh12 = [];
      for (let cal = 1; cal <= 12; cal++) {
        const key = String(cal).padStart(2, '0');
        const rain = [];
        const temp = [];
        const root = [];
        for (let y = NORMALS_FROM; y <= end; y++) {
          const k = `${y}${key}`;
          // Monthly rain comes as millimetres a day on average
          if (p.PRECTOTCORR?.[k] > -900) rain.push(p.PRECTOTCORR[k] * daysIn(`${y}-${key}`));
          if (p.T2M?.[k] > -900) temp.push(p.T2M[k]);
          if (p.GWETROOT?.[k] > -900) root.push(p.GWETROOT[k]);
        }
        const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
        fresh12.push({
          cal,
          rainMm: rain.length ? Math.round(avg(rain)) : null,
          tempC: temp.length ? Math.round(avg(temp) * 10) / 10 : null,
          soilRoot: root.length ? Math.round(avg(root) * 100) / 100 : null,
          years: rain.length
        });
      }
      for (const f of fresh12) {
        await query(
          `INSERT INTO weather_normals (lat_key, lon_key, cal_month, rain_mm, temp_c, soil_root, years, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (lat_key, lon_key, cal_month) DO UPDATE SET rain_mm = $4, temp_c = $5, soil_root = $6, years = $7, fetched_at = NOW()`,
          [latKey, lonKey, f.cal, f.rainMm, f.tempC, f.soilRoot, f.years]
        );
      }
      return new Map(fresh12.map((f) => [f.cal, f]));
    } catch (err) {
      console.error('Weather normals fetch failed:', err.message);
    }
  }
  return new Map(rows.map((r) => [r.cal_month, { rainMm: num(r.rain_mm), tempC: num(r.temp_c), soilRoot: num(r.soil_root), years: r.years }]));
}
