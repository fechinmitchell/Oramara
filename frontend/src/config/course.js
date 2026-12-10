// oramara/frontend/src/config/course.js
// Words, colours and small helpers shared by the golf course page and the printed course report.
// Spot words match the pitches: Healthy, Stressed, Distressed and Worn. The score is called Turf health.

export const SPOTS = [
  { key: 'healthy_pct', short: 'healthyPct', label: 'Healthy', colour: '#289648' },
  { key: 'stressed_pct', short: 'stressedPct', label: 'Stressed', colour: '#d6aa32' },
  { key: 'distressed_pct', short: 'distressedPct', label: 'Distressed', colour: '#c83228' },
  { key: 'worn_pct', short: 'wornPct', label: 'Worn', colour: '#7d4820' }
];

export const KIND_LABEL = { green: 'Green', fairway: 'Fairway', tee: 'Tees', bunker: 'Bunkers' };
export const KIND_ORDER = ['green', 'fairway', 'tee'];

// Map styles for each surface while laying out the course
export const KIND_STYLE = {
  green: { color: '#ffffff', weight: 2.5, fillColor: '#ffffff', fillOpacity: 0.08 },
  fairway: { color: '#b9f27c', weight: 2, fillColor: '#b9f27c', fillOpacity: 0.06 },
  tee: { color: '#8fd3ff', weight: 2, fillColor: '#8fd3ff', fillOpacity: 0.12 },
  bunker: { color: '#f3d98b', weight: 1.8, fillColor: '#f3d98b', fillOpacity: 0.15 }
};

// Bunkers are judged on their sand, not their grass
export const BUNKER_SPOTS = [
  { key: 'healthy_pct', short: 'healthyPct', label: 'Clean sand', colour: '#e3c77e' },
  { key: 'stressed_pct', short: 'stressedPct', label: 'Grass or weeds', colour: '#289648' },
  { key: 'distressed_pct', short: 'distressedPct', label: 'Wet or dark', colour: '#465a82' }
];

// Turns a list of hole numbers into a short form for links and titles: [1,2,3,7] becomes "1-3,7"
export function holeRanges(list) {
  const ns = [...new Set(list)].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    out.push(j > i ? `${ns[i]}-${ns[j]}` : `${ns[i]}`);
    i = j;
  }
  return out.join(',');
}

// The same in words for a report title: "Holes 1 to 9", "Holes 1 to 3 and 7", "Hole 5"
export function holesInWords(list) {
  const parts = holeRanges(list).split(',').filter(Boolean).map((r) => r.replace('-', ' to '));
  if (!parts.length) return '';
  const word = list.length === 1 ? 'Hole' : 'Holes';
  return parts.length === 1 ? `${word} ${parts[0]}` : `${word} ${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export const BAND = {
  good: { label: 'Good', colour: '#2f8f4e' },
  fair: { label: 'Fair', colour: '#c2902a' },
  poor: { label: 'Needs work', colour: '#c4392f' },
  none: { label: 'Not measured', colour: '#8a9a99' }
};

export function bandOf(score) {
  if (!Number.isFinite(score)) return 'none';
  if (score >= 80) return 'good';
  if (score >= 65) return 'fair';
  return 'poor';
}

export const scoreColour = (score) => BAND[bandOf(score)].colour;

// Rough area of a [[lat, lon]] outline in square metres
export function areaM2(pts) {
  if (!pts || pts.length < 3) return 0;
  const k = Math.cos((pts[0][0] * Math.PI) / 180);
  const xy = pts.map(([la, lo]) => [lo * 111320 * k, la * 111320]);
  let sum = 0;
  for (let i = 0, j = xy.length - 1; i < xy.length; j = i++) sum += xy[j][0] * xy[i][1] - xy[i][0] * xy[j][1];
  return Math.abs(sum / 2);
}

export const centreOf = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

// Where a hole's number badge sits: on its green, else the end of its line, else any surface
export function badgeSpot(h) {
  if (h.green?.length) return centreOf(h.green);
  if (h.line?.length) return h.line[h.line.length - 1];
  const any = h.fairways?.[0] || h.tees?.[0];
  return any ? centreOf(any) : null;
}

// Every point of a hole, for fitting the map to it
export const holePoints = (h) => [...(h.line || []), ...(h.green || []), ...(h.tees || []).flat(), ...(h.fairways || []).flat(), ...(h.bunkers || []).flat()];

export const fmtM2 = (m2) => (m2 >= 10000 ? `${(m2 / 10000).toFixed(2)} ha` : `${Math.round(m2).toLocaleString('en-IE')} m²`);
