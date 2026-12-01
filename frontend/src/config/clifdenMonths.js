// oramara/frontend/src/config/clifdenMonths.js
// Twelve months of the Clifden GAA main pitch from space, shown on the FieldFalcon home page map.
// Made with the same method every club gets (backend/src/services/sentinel.js), from the public Sentinel 2 archive
// on AWS (Element84 Earth Search, Copernicus data):
//   only views that see most of the pitch clear of cloud count, each 10 m square is compared with the pitch's own
//   better turf that month, brown or bare looking squares (bare soil index) count as thin, and squares touching
//   the outline are left out so the car park and paths cannot bleed in.
// ndvi is the typical (median) vigour of the pitch. moisture is the typical moisture index (NDMI).
// Rain and temperature: NASA POWER daily data summed by month (public domain), an estimate for the area.
// November rain runs to the 28th. Made once and saved here, so visitors never use any API.

export const CLIFDEN_MAP = {
  club: 'Clifden GAA',
  centre: [53.49177, -10.01685],
  pitch: [[53.4924544, -10.017201], [53.4912529, -10.0176904], [53.4910806, -10.0164952], [53.4922822, -10.0160059]],
  bounds: [[53.490685, -10.018298], [53.492867, -10.015335]],
  months: [
    { month: '2025-12', ndvi: null, strongPct: null, moderatePct: null, thinPct: null, brownPct: null, moisture: null, rainMm: 151, tempC: 8.1, image: null },
    { month: '2026-01', ndvi: 0.85, strongPct: 52, moderatePct: 23, thinPct: 25, brownPct: 0, moisture: 0.432, rainMm: 152, tempC: 6.6, image: '/images/fieldfalcon/months/clifden-2026-01.webp' },
    { month: '2026-02', ndvi: null, strongPct: null, moderatePct: null, thinPct: null, brownPct: null, moisture: null, rainMm: 102, tempC: 7.5, image: null },
    { month: '2026-03', ndvi: 0.876, strongPct: 67, moderatePct: 19, thinPct: 14, brownPct: 0, moisture: 0.433, rainMm: 123, tempC: 8.3, image: '/images/fieldfalcon/months/clifden-2026-03.webp' },
    { month: '2026-04', ndvi: 0.855, strongPct: 67, moderatePct: 20, thinPct: 13, brownPct: 0, moisture: 0.368, rainMm: 116, tempC: 9.4, image: '/images/fieldfalcon/months/clifden-2026-04.webp' },
    { month: '2026-05', ndvi: 0.856, strongPct: 70, moderatePct: 20, thinPct: 10, brownPct: 0, moisture: 0.358, rainMm: 80, tempC: 11.6, image: '/images/fieldfalcon/months/clifden-2026-05.webp' },
    { month: '2026-06', ndvi: 0.798, strongPct: 61, moderatePct: 32, thinPct: 7, brownPct: 0, moisture: 0.347, rainMm: 130, tempC: 14.1, image: '/images/fieldfalcon/months/clifden-2026-06.webp' },
    { month: '2026-07', ndvi: 0.785, strongPct: 60, moderatePct: 17, thinPct: 23, brownPct: 0, moisture: 0.293, rainMm: 41, tempC: 16.1, image: '/images/fieldfalcon/months/clifden-2026-07.webp' },
    { month: '2026-08', ndvi: 0.824, strongPct: 56, moderatePct: 33, thinPct: 11, brownPct: 0, moisture: 0.341, rainMm: 88, tempC: 15.8, image: '/images/fieldfalcon/months/clifden-2026-08.webp' },
    { month: '2026-09', ndvi: 0.826, strongPct: 50, moderatePct: 42, thinPct: 8, brownPct: 0, moisture: 0.411, rainMm: 130, tempC: 15.1, image: '/images/fieldfalcon/months/clifden-2026-09.webp' },
    { month: '2026-10', ndvi: 0.897, strongPct: 69, moderatePct: 19, thinPct: 12, brownPct: 0, moisture: 0.422, rainMm: 185, tempC: 12.2, image: '/images/fieldfalcon/months/clifden-2026-10.webp' },
    { month: '2026-11', ndvi: 0.787, strongPct: 51, moderatePct: 32, thinPct: 17, brownPct: 0, moisture: 0.407, rainMm: 117, tempC: 8.5, image: '/images/fieldfalcon/months/clifden-2026-11.webp' }
  ]
};

// Spot check from the aerial photo: every 18 cm of the pitch judged by its shade of green against the pitch's own
// better turf, with brown and bare looking turf picked out. Made with the same code clubs get in their report
// (backend/src/services/turfAnalysis.js). It shows one day, the day the photo was taken, not a month.
export const CLIFDEN_SPOT = {
  image: '/images/fieldfalcon/spot-check-clifden.webp',
  bounds: [
    [53.49079995, -10.01816064],
    [53.492734, -10.01553476]
  ],
  date: '2025-05-14',
  source: 'Esri World Imagery',
  resolutionM: 0.34,
  finePct: 80.9,
  stepPct: 16.2,
  behindPct: 2.3,
  brownPct: 0.6,
  score: 89,
  playScore: 92,
  edgeScore: 82,
  spots: [
    'A (the worst zone): a brown streak running into the bottom goalmouth',
    'Pale and brown patches in the bottom left corner',
    'A paler strip down the right side, worst near the top',
    'Scattered pale patches across the left half'
  ]
};
