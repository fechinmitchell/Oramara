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

// Spot checks from the aerial photos: every 18 cm of the pitch judged by its shade of green against the pitch's own
// better turf, with worn (brown, dead or bare looking) turf picked out. Made with the same code clubs get in their
// report (backend/src/services/turfAnalysis.js). Each one shows the day its photo was taken, not a month.
// Free aerial photos are only taken every year or two: these are every clear one Esri's archive (World Imagery
// Wayback) holds for Clifden at this detail. Older ones (2012, 2015) are too hazy or too coarse to judge turf.
const SPOT_BOUNDS = [
  [53.49079995, -10.01816064],
  [53.492734, -10.01553476]
];
export const CLIFDEN_SPOTS = [
  {
    date: '2017-04-08',
    image: '/images/fieldfalcon/spot-check-clifden-2017-04-08.webp',
    wayback: 11060, // Esri World Imagery Wayback release that shows this photo
    bounds: SPOT_BOUNDS,
    resolutionM: 0.5,
    healthyPct: 84.3,
    stressedPct: 13,
    distressedPct: 2.7,
    wornPct: 0,
    spots: ['A distressed patch near the bottom goal, on the left', 'A band of stressed turf across the top half']
  },
  {
    date: '2024-05-19',
    image: '/images/fieldfalcon/spot-check-clifden-2024-05-19.webp',
    wayback: 6543, // Esri World Imagery Wayback release that shows this photo
    bounds: SPOT_BOUNDS,
    resolutionM: 0.46,
    healthyPct: 91.1,
    stressedPct: 7.4,
    distressedPct: 1.3,
    wornPct: 0.3,
    spots: ['Worn goalmouths at both ends', 'A stressed strip down the right side', 'Small stressed patches in the bottom left corner']
  },
  {
    date: '2025-05-14',
    image: '/images/fieldfalcon/spot-check-clifden-2025-05-14.webp',
    wayback: 22869, // Esri World Imagery Wayback release that shows this photo
    bounds: SPOT_BOUNDS,
    resolutionM: 0.34,
    healthyPct: 80.9,
    stressedPct: 16.2,
    distressedPct: 2.3,
    wornPct: 0.6,
    spots: [
      'A (the worst zone): a worn streak running into the bottom goalmouth',
      'Distressed and worn patches in the bottom left corner',
      'A stressed strip down the right side, worst near the top',
      'Scattered stressed patches across the left half'
    ]
  }
];
