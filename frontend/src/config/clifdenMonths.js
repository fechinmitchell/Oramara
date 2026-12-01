// oramara/frontend/src/config/clifdenMonths.js
// Twelve months of the Clifden GAA main pitch from space, shown on the FieldFalcon home page map.
// Vigour (NDVI): Sentinel 2 L2A from the public Element84 Earth Search archive (Copernicus data),
// the best clear value of every 10 m pixel in the month, the same method as backend/src/services/sentinel.js.
// Rain and temperature: NASA POWER daily data summed by month (public domain), an estimate for the area.
// November rain runs to the 28th. Made once and saved here, so visitors never use any API.

export const CLIFDEN_MAP = {
  club: 'Clifden GAA',
  centre: [53.49177, -10.01685],
  pitch: [[53.4924544, -10.017201], [53.4912529, -10.0176904], [53.4910806, -10.0164952], [53.4922822, -10.0160059]],
  bounds: [[53.490411, -10.018743], [53.493141, -10.014889]],
  months: [
  { month: '2025-12', ndvi: null, strongPct: null, moderatePct: null, thinPct: null, rainMm: 151, tempC: 8.1, image: null },
  { month: '2026-01', ndvi: 0.838, strongPct: 96, moderatePct: 4, thinPct: 0, rainMm: 152, tempC: 6.6, image: '/images/fieldfalcon/months/clifden-2026-01.webp' },
  { month: '2026-02', ndvi: null, strongPct: null, moderatePct: null, thinPct: null, rainMm: 102, tempC: 7.5, image: null },
  { month: '2026-03', ndvi: 0.89, strongPct: 98, moderatePct: 2, thinPct: 0, rainMm: 123, tempC: 8.3, image: '/images/fieldfalcon/months/clifden-2026-03.webp' },
  { month: '2026-04', ndvi: 0.846, strongPct: 98, moderatePct: 1, thinPct: 1, rainMm: 116, tempC: 9.4, image: '/images/fieldfalcon/months/clifden-2026-04.webp' },
  { month: '2026-05', ndvi: 0.851, strongPct: 97, moderatePct: 1, thinPct: 2, rainMm: 80, tempC: 11.6, image: '/images/fieldfalcon/months/clifden-2026-05.webp' },
  { month: '2026-06', ndvi: 0.784, strongPct: 86, moderatePct: 13, thinPct: 2, rainMm: 130, tempC: 14.1, image: '/images/fieldfalcon/months/clifden-2026-06.webp' },
  { month: '2026-07', ndvi: 0.8, strongPct: 95, moderatePct: 4, thinPct: 2, rainMm: 41, tempC: 16.1, image: '/images/fieldfalcon/months/clifden-2026-07.webp' },
  { month: '2026-08', ndvi: 0.806, strongPct: 92, moderatePct: 6, thinPct: 2, rainMm: 88, tempC: 15.8, image: '/images/fieldfalcon/months/clifden-2026-08.webp' },
  { month: '2026-09', ndvi: 0.835, strongPct: 97, moderatePct: 3, thinPct: 0, rainMm: 130, tempC: 15.1, image: '/images/fieldfalcon/months/clifden-2026-09.webp' },
  { month: '2026-10', ndvi: 0.898, strongPct: 98, moderatePct: 2, thinPct: 0, rainMm: 185, tempC: 12.2, image: '/images/fieldfalcon/months/clifden-2026-10.webp' },
  { month: '2026-11', ndvi: 0.887, strongPct: 98, moderatePct: 2, thinPct: 0, rainMm: 117, tempC: 8.5, image: '/images/fieldfalcon/months/clifden-2026-11.webp' }
  ]
};
