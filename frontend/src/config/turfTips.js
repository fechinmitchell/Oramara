// oramara/frontend/src/config/turfTips.js
// Care tips for one month of a pitch, worked out from simple rules: the time of year, the rain that fell,
// the average temperature and how strong the turf looked from space. No AI and no API calls,
// so showing tips costs nothing however many people look.

const DRY_MM = 50;
const WET_MM = 150;

export function rainWord(mm) {
  if (mm === null || mm === undefined) return null;
  if (mm < DRY_MM) return 'Dry month';
  if (mm > WET_MM) return 'Very wet month';
  if (mm > 110) return 'Wet month';
  return 'About normal';
}

// How the pitch is doing that month, from a month's readings ({ ndvi, strongPct, moderatePct }).
// Irish grass reads high all year, so the word follows the turf health score, which looks at how much of the
// pitch keeps up with its own best turf. Very low typical readings can never count as strong.
export function vigourWord(m) {
  const score = healthScore(m);
  if (score === null) return { word: 'Too cloudy to see', tone: 'grey' };
  if (score < 65 || m.ndvi < 0.6) return { word: 'Needs work', tone: 'red' };
  if (score < 78 || m.ndvi < 0.7) return { word: 'Fair', tone: 'gold' };
  return { word: 'Strong', tone: 'green' };
}

// Where a score sits on the good to poor meter: most pitches land between 40 and 95, so that range fills the bar
export function meterPosition(score) {
  return Math.max(3, Math.min(97, ((score - 40) / 55) * 100));
}

// Turf health out of 100 for a month: squares as good as the pitch's best turf count in full, a step behind counts half
export function healthScore(m) {
  if (!m || m.strongPct === null || m.strongPct === undefined || m.ndvi === null || m.ndvi === undefined) return null;
  return Math.round(m.strongPct + (m.moderatePct ?? 0) / 2);
}

// Up to three tips, most useful first
export function tipsFor({ month, rainMm, tempC, ndvi, prevNdvi, thinPct = null, brownPct = null, moisture = null }) {
  const m = Number(String(month).slice(5, 7));
  const tips = [];
  const seen = []; // what the satellite saw comes first: it is about this pitch, not pitches in general
  const growing = tempC === null || tempC === undefined ? m >= 4 && m <= 10 : tempC >= 8;
  const drop = ndvi !== null && prevNdvi !== null && prevNdvi !== undefined && ndvi < prevNdvi - 0.04;

  // Rain first: it decides what the surface can take this month
  if (rainMm > WET_MM) {
    tips.push('Ground will be soft. Move training off the goalmouths and centre, and keep heavy machines off.');
    if (growing) tips.push('Spike or slit the worst areas once the surface firms up, to get air and water moving.');
    else tips.push('Check drains and outfalls are running freely and clear any blocked ones before the next spell.');
  } else if (rainMm !== null && rainMm !== undefined && rainMm < DRY_MM) {
    tips.push('A dry month. Raise the mowing height and water worn areas in the evening if you can.');
    if (growing) tips.push('Hold off on feeding with fertiliser until rain returns; Oramara Liquid Turf Biostimulant helps grass cope with dry stress.');
  }

  // Time of year
  if (m === 3 || m === 4) tips.push('Spring start: a light first cut, then overseed thin areas as soil warms above 8°C.');
  else if (m === 5 || m === 6) tips.push('Peak growth: mow little and often and repair goalmouths straight after matches.');
  else if (m === 7 || m === 8) tips.push('Mid season: rotate training areas and keep an eye on wear down the centre.');
  else if (m === 9 || m === 10) tips.push('Autumn renovation window: scarify, aerate and overseed while the soil is still warm.');
  else if (m === 11 || m === 12 || m === 1 || m === 2) tips.push('Winter: keep off when waterlogged or frozen and brush off worm casts on dry days.');

  // What the satellite saw
  if (brownPct >= 3) seen.push(`About ${Math.round(brownPct)}% of the pitch looks worn (brown, dead or bare) from space. Overseed those areas and keep play off them while they fill in.`);
  if (thinPct >= 15) seen.push(`About ${Math.round(thinPct)}% of the pitch looks distressed next to the rest. The red areas on the map are where to start.`);
  if (moisture !== null && moisture !== undefined && moisture < 0.3 && rainMm !== null && rainMm !== undefined && rainMm < 90)
    seen.push('The grass is holding less water than usual. Water worn areas and hold off on heavy use until it recovers.');
  if (drop) seen.push('Turf health dropped on last month. Walk the pitch to find the weak patches before they spread.');
  else if (ndvi !== null && ndvi !== undefined && ndvi < 0.6) seen.push('Turf health is low. Check for compaction and wet spots, and repair the weakest zones first.');
  else if (ndvi !== null && ndvi !== undefined && ndvi >= 0.8 && (thinPct ?? 0) < 10 && !seen.length)
    tips.push('The turf is strong and even. Keep the routine going and protect it from overuse.');

  return [...seen.slice(0, 2), ...tips].slice(0, 3);
}
