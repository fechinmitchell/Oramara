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

export function vigourWord(ndvi) {
  if (ndvi === null || ndvi === undefined) return { word: 'Too cloudy to see', tone: 'grey' };
  if (ndvi >= 0.75) return { word: 'Strong', tone: 'green' };
  if (ndvi >= 0.6) return { word: 'Moderate', tone: 'gold' };
  return { word: 'Weak', tone: 'red' };
}

// Up to three tips, most useful first
export function tipsFor({ month, rainMm, tempC, ndvi, prevNdvi }) {
  const m = Number(String(month).slice(5, 7));
  const tips = [];
  const growing = tempC === null || tempC === undefined ? m >= 4 && m <= 10 : tempC >= 8;
  const drop = ndvi !== null && prevNdvi !== null && prevNdvi !== undefined && ndvi < prevNdvi - 0.04;

  // Rain first: it decides what the surface can take this month
  if (rainMm > WET_MM) {
    tips.push('Ground will be soft. Move training off the goalmouths and centre, and keep heavy machines off.');
    if (growing) tips.push('Spike or slit the worst areas once the surface firms up, to get air and water moving.');
    else tips.push('Check drains and outfalls are running freely and clear any blocked ones before the next spell.');
  } else if (rainMm !== null && rainMm !== undefined && rainMm < DRY_MM) {
    tips.push('A dry month. Raise the mowing height and water worn areas in the evening if you can.');
    if (growing) tips.push('Hold off on feeding with fertiliser until rain returns; a seaweed spray helps grass cope with dry stress.');
  }

  // Time of year
  if (m === 3 || m === 4) tips.push('Spring start: a light first cut, then overseed thin areas as soil warms above 8°C.');
  else if (m === 5 || m === 6) tips.push('Peak growth: mow little and often and repair goalmouths straight after matches.');
  else if (m === 7 || m === 8) tips.push('Mid season: rotate training areas and keep an eye on wear down the centre.');
  else if (m === 9 || m === 10) tips.push('Autumn renovation window: scarify, aerate and overseed while the soil is still warm.');
  else if (m === 11 || m === 12 || m === 1 || m === 2) tips.push('Winter: keep off when waterlogged or frozen and brush off worm casts on dry days.');

  // What the satellite saw
  if (drop) tips.push('Vigour dropped on last month. Walk the pitch to find the weak patches before they spread.');
  else if (ndvi !== null && ndvi !== undefined && ndvi < 0.6) tips.push('Vigour is low. Check for compaction and wet spots, and repair the weakest zones first.');
  else if (ndvi !== null && ndvi !== undefined && ndvi >= 0.8 && tips.length < 3) tips.push('The turf is strong. Keep the routine going and protect it from overuse.');

  return tips.slice(0, 3);
}
