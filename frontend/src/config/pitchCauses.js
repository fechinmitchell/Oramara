// oramara/frontend/src/config/pitchCauses.js
// Why a pitch looks as it does in a month, from simple rules and no AI: how the month compares with the pitch's
// own normal for that time of year, the rain and soil wetness against the usual for the area, the air near the
// pitch and how sure the satellite reading is. Each part gives one plain line; the likely cause comes last.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (ym) => MONTHS[Number(ym.slice(5)) - 1];

// The pitch against its own normal
function normalLine(month, n, status) {
  const name = monthName(month);
  if (!n || n.normalNdvi === null || n.normalNdvi === undefined) {
    if (status === 'working') return { tone: 'grey', text: `We are reading this pitch's past years to learn what is normal for it in ${name}. Check back in a few minutes.` };
    return { tone: 'grey', text: `Not enough clear past years yet to know what is normal for this pitch in ${name}.` };
  }
  if (n.flag === null || n.flag === undefined) return { tone: 'grey', text: `Too cloudy that month to compare with this pitch's normal.` };
  const since = n.firstYear ? ` since ${n.firstYear}` : '';
  const base = `compared with ${n.years} other years${since}`;
  if (n.flag === 'well_below') return { tone: 'red', text: `Well below how this pitch usually looks in ${name} (${base}).` };
  if (n.flag === 'below') return { tone: 'gold', text: `Below how this pitch usually looks in ${name} (${base}).` };
  if (n.flag === 'above') return { tone: 'green', text: `Better than this pitch usually looks in ${name} (${base}).` };
  return { tone: 'green', text: `About normal for this pitch in ${name} (${base}).` };
}

// The usual rain for the days counted: a month still running is compared with the usual for its days so far
function usualRain(w) {
  if (!w?.rainNormalMm) return null;
  if (w.complete !== false || !w.days) return w.rainNormalMm;
  const [y, m] = w.month.split('-').map(Number);
  return Math.round((w.rainNormalMm * w.days) / new Date(Date.UTC(y, m, 0)).getUTCDate());
}

function rainShare(w) {
  const usual = usualRain(w);
  if (!w || w.rainMm === null || w.rainMm === undefined || !usual) return null;
  return w.rainMm / usual;
}

function rainLine(month, w) {
  if (!w || w.rainMm === null || w.rainMm === undefined) return null;
  const share = rainShare(w);
  const sofar = w.complete === false ? ' so far' : '';
  if (share === null) return { tone: 'grey', text: `${w.rainMm} mm of rain fell near you${sofar}.` };
  const word =
    share < 0.6 ? 'much drier than usual' : share < 0.85 ? 'drier than usual' : share > 1.4 ? 'much wetter than usual' : share > 1.15 ? 'wetter than usual' : 'about the usual';
  const tone = share < 0.6 || share > 1.4 ? 'gold' : 'green';
  const usual = w.complete === false ? `usually about ${usualRain(w)} mm by now` : `usually ${w.rainNormalMm} mm`;
  return { tone, text: `${w.rainMm} mm of rain${sofar}, ${word} for ${monthName(month)} here (${usual}).` };
}

function soilState(w) {
  if (!w || w.soilRoot === null || w.soilRoot === undefined) return null;
  if (w.soilRoot >= 0.95 || (w.soilTop ?? 0) >= 0.97) return 'soaked';
  if (w.soilRootNormal !== null && w.soilRootNormal !== undefined) {
    if (w.soilRoot - w.soilRootNormal <= -0.08) return 'dry';
    if (w.soilRoot - w.soilRootNormal >= 0.05) return 'wet';
  }
  return 'usual';
}

function soilLine(w) {
  const s = soilState(w);
  if (!s) return null;
  const pct = Math.round(w.soilRoot * 100);
  if (s === 'soaked') return { tone: 'gold', text: `The ground was close to waterlogged (${pct}% wet at root depth).` };
  if (s === 'dry') return { tone: 'gold', text: `The ground was drier than usual at root depth (${pct}% wet, usually ${Math.round(w.soilRootNormal * 100)}%).` };
  if (s === 'wet') return { tone: 'grey', text: `The ground was wetter than usual at root depth (${pct}% wet).` };
  return { tone: 'green', text: `Ground wetness at root depth was about usual (${pct}% wet).` };
}

const AIR_TEXT = {
  ozone: 'Ozone in the air was raised. In sunny spells ozone can yellow grass leaves and slow growth.',
  ozone_high: 'Ozone in the air was high, above the level set to protect plants. It can yellow grass leaves and slow growth.',
  no2: 'Traffic fumes (nitrogen dioxide) were above the level set to protect plants, so a busy road nearby may be playing a part.',
  so2: 'Sulphur dioxide was above the level set to protect plants. Check for a nearby chimney or works.',
  dust: 'Dust in the air was high. Dust can coat the leaves and dull the grass near quarries, building sites or unsealed roads.'
};

function airLines(a) {
  if (!a || !a.hours) return [];
  if (!a.flags?.length) return [{ tone: 'green', text: 'The air near the pitch was clean, so air is unlikely to be the cause.' }];
  return a.flags.map((f) => ({ tone: 'gold', text: AIR_TEXT[f.kind === 'ozone' && f.level === 'high' ? 'ozone_high' : f.kind] }));
}

function sureLine(m) {
  if (!m?.confidence) return null;
  const views = m.views === 1 ? 'one clear view' : `${m.views} clear views`;
  if (m.confidence === 'High') return { tone: 'green', text: `How sure we are: high. ${views[0].toUpperCase()}${views.slice(1)} saw the whole pitch that month.` };
  if (m.confidence === 'Medium') return { tone: 'grey', text: `How sure we are: fair. ${views[0].toUpperCase()}${views.slice(1)} saw most of the pitch that month.` };
  const paler = m.views > 1 ? ' Paler squares on the map were seen only once.' : '';
  return { tone: 'gold', text: `How sure we are: low. Only ${views} saw the pitch through the cloud that month, so treat small changes with care.${paler}` };
}

// The likely cause, worked out only when the month sits below the pitch's normal
function causeOf(n, w, a) {
  if (!n || (n.flag !== 'below' && n.flag !== 'well_below')) return null;
  const share = rainShare(w);
  const soil = soilState(w);
  const cold = w && w.tempC !== null && w.tempC !== undefined && (w.tempC < 6 || (w.tempNormalC != null && w.tempC < w.tempNormalC - 1.5));
  const causes = [];
  if ((share !== null && share < 0.6) || soil === 'dry') causes.push('Dry weather looks the likely cause. The grass was short of water, so raise the mowing height and water worn areas in the evening if you can.');
  if (soil === 'soaked') causes.push('Wet ground looks the likely cause. Waterlogged soil starves the roots of air and the surface cuts up easily, so rest the worst areas and spike when it firms up.');
  else if ((share !== null && share > 1.4) || soil === 'wet') causes.push('A wet month looks the likely cause. Soft ground cuts up easily under play, so rest the worst areas and spike when it firms up.');
  if (cold) causes.push('Cold weather is playing a part. Grass barely grows below about 6°C, so wear does not grow back until it warms up.');
  if (a?.flags?.length) causes.push('The air may be adding to it, though in Ireland air is rarely the main cause on its own.');
  if (!causes.length) causes.push('Nothing in the weather or the air stands out enough to explain it, so the drop is more likely down to use, feeding or disease. Walk the weak spots and check the roots.');
  return causes;
}

// Everything for one month: { lines: [{ tone, text }], causes: [text] or null }
export function whyFor({ month, satMonth, normal, normalStatus, weather, air }) {
  if (!month) return { lines: [], causes: null };
  const lines = [normalLine(month, normal, normalStatus), rainLine(month, weather), soilLine(weather), ...airLines(air), sureLine(satMonth)].filter(Boolean);
  return { lines, causes: causeOf(normal, weather, air) };
}

// Short words for one month in a table row, each with a tone: the turf against its normal, rain, ground and air
const AIR_SHORT = { ozone: 'Ozone raised', no2: 'Traffic fumes', so2: 'Sulphur dioxide', dust: 'Dusty' };

export function monthCells({ month, satMonth, normal, weather, air }) {
  const n = normal;
  const turf =
    !n || n.normalNdvi === null || n.normalNdvi === undefined
      ? { tone: 'grey', text: 'Still learning' }
      : n.flag === null || n.flag === undefined
        ? { tone: 'grey', text: 'Cloud' }
        : n.flag === 'well_below'
          ? { tone: 'red', text: 'Well below normal' }
          : n.flag === 'below'
            ? { tone: 'gold', text: 'Below normal' }
            : n.flag === 'above'
              ? { tone: 'green', text: 'Better than normal' }
              : { tone: 'green', text: 'About normal' };

  let rain = null;
  if (weather && weather.rainMm !== null && weather.rainMm !== undefined) {
    const share = rainShare(weather);
    const sofar = weather.complete === false ? ' so far' : '';
    const word =
      share === null ? '' : share < 0.6 ? ', much drier' : share < 0.85 ? ', drier' : share > 1.4 ? ', much wetter' : share > 1.15 ? ', wetter' : ', usual';
    rain = { tone: share !== null && (share < 0.6 || share > 1.4) ? 'gold' : 'green', text: `${weather.rainMm} mm${sofar}${word}` };
  }

  const s = soilState(weather);
  const soil = !s
    ? null
    : {
        tone: s === 'usual' ? 'green' : s === 'wet' ? 'grey' : 'gold',
        text: `${{ soaked: 'Waterlogged', dry: 'Drier than usual', wet: 'Wetter than usual', usual: 'Usual' }[s]} (${Math.round(weather.soilRoot * 100)}%)`
      };

  const airCell = !air || !air.hours ? null : !air.flags?.length ? { tone: 'green', text: 'Clean' } : { tone: 'gold', text: air.flags.map((f) => AIR_SHORT[f.kind]).join(', ') };
  const sure = satMonth && !satMonth.clear
    ? { tone: 'grey', text: 'No clear view' }
    : satMonth?.confidence
    ? { tone: satMonth.confidence === 'High' ? 'green' : satMonth.confidence === 'Low' ? 'gold' : 'grey', text: satMonth.confidence === 'Medium' ? 'Fair' : satMonth.confidence }
    : null;
  return { month, turf, rain, soil, air: airCell, sure, causes: causeOf(normal, weather, air) };
}

// Colour scales for the rain, ground and air maps, shared by the area map, the pitch and the keys.
// Rain is against the usual for the place and month: brown drier, grey usual, blue wetter.
// Ground is how full the soil is at root depth: light to dark blue as it gets wetter.
// Air is a status: clean, fair, raised (above a level set to protect plants) or high, always with its word.
export const SCALES = {
  rain: [
    { word: 'Much drier', color: '#a8692a' },
    { word: 'Drier', color: '#d8b27a' },
    { word: 'Usual', color: '#c9d1cf' },
    { word: 'Wetter', color: '#7fb2e0' },
    { word: 'Much wetter', color: '#2a5fb0' }
  ],
  soil: [
    { word: 'Dry, under 60%', color: '#e6eff8' },
    { word: '60 to 75%', color: '#b6d2ee' },
    { word: '75 to 85%', color: '#7fb2e0' },
    { word: '85 to 95%', color: '#3d7fc8' },
    { word: 'Waterlogged, 95%+', color: '#1d4a8f' }
  ],
  air: [
    { word: 'Clean', color: '#3fa35f' },
    { word: 'Fair', color: '#d9b25a' },
    { word: 'Raised', color: '#e07a2e' },
    { word: 'High', color: '#c4392f' }
  ]
};

export function rainStep(share) {
  if (share === null || share === undefined) return 2;
  return share < 0.6 ? 0 : share < 0.85 ? 1 : share <= 1.15 ? 2 : share <= 1.4 ? 3 : 4;
}
export function soilStep(wet) {
  return wet < 0.6 ? 0 : wet < 0.75 ? 1 : wet < 0.85 ? 2 : wet < 0.95 ? 3 : 4;
}
// Air: how close the worst gas or dust came to the level set to protect plants
const AIR_LINES = { no2: 30, so2: 20, pm10: 40, aot40: 2000 };
export function airStep(a) {
  if (!a) return 0;
  const flags = a.flags || [];
  if (flags.some((f) => f.level === 'high') || flags.length > 1) return 3;
  if (flags.length) return 2;
  const worst = Math.max(0, ...Object.entries(AIR_LINES).map(([k, line]) => (a[k] == null ? 0 : Number(a[k]) / line)));
  return worst >= 0.5 ? 1 : 0;
}
const stepsAt = (kind, on) => SCALES[kind].map((x, i) => ({ ...x, on: i === on }));

// '20% wetter than usual' or 'About usual', for the tag on the map
function compareLine(now, usual, more, less) {
  if (!usual) return null;
  const pct = Math.round(((now - usual) / usual) * 100);
  if (Math.abs(pct) < 5) return 'About usual';
  return `${Math.abs(pct)}% ${pct > 0 ? more : less} than usual`;
}

// '6 points wetter than usual' for ground wetness, which is already a share
function pointsLine(now, usual) {
  const d = now - usual;
  if (Math.abs(d) < 2) return 'About usual';
  return `${Math.abs(d)} points ${d > 0 ? 'wetter' : 'drier'} than usual`;
}

// Map layers for one month at the pitch: rain, ground wetness and air, each with a colour and a short key
export function mapLayers({ month, weather, air }) {
  const name = monthName(month);
  const layers = {};

  if (weather && weather.rainMm !== null && weather.rainMm !== undefined) {
    const at = rainStep(rainShare(weather));
    const usual = usualRain(weather);
    layers.rain = {
      color: SCALES.rain[at].color,
      value: `${weather.rainMm} mm`,
      text: `${weather.rainMm} mm of rain${weather.complete === false ? ' so far' : ''} at the pitch in ${name}${usual ? `, usually ${usual} mm` : ''}.`,
      steps: stepsAt('rain', at),
      tag: {
        title: `Rain in ${name}${weather.complete === false ? ' so far' : ''}`,
        now: weather.rainMm,
        usual,
        unit: 'mm',
        compare: compareLine(weather.rainMm, usual, 'wetter', 'drier')
      }
    };
  }

  if (weather && weather.soilRoot !== null && weather.soilRoot !== undefined) {
    const at = soilStep(weather.soilRoot);
    const usual = weather.soilRootNormal != null ? `, usually ${Math.round(weather.soilRootNormal * 100)}%` : '';
    layers.soil = {
      color: SCALES.soil[at].color,
      value: `${Math.round(weather.soilRoot * 100)}%`,
      text: `The ground at root depth was ${Math.round(weather.soilRoot * 100)}% wet at the pitch in ${name}${usual}. 100% is waterlogged.`,
      steps: stepsAt('soil', at),
      tag: {
        title: `Ground wetness in ${name}`,
        now: Math.round(weather.soilRoot * 100),
        usual: weather.soilRootNormal != null ? Math.round(weather.soilRootNormal * 100) : null,
        unit: '%',
        max: 100,
        compare:
          weather.soilRootNormal != null
            ? pointsLine(Math.round(weather.soilRoot * 100), Math.round(weather.soilRootNormal * 100))
            : '100% is waterlogged'
      }
    };
  }

  if (air && air.hours) {
    const at = airStep(air);
    const flags = air.flags || [];
    const what = { ozone: 'ozone', no2: 'traffic fumes', so2: 'sulphur dioxide', dust: 'dust' };
    layers.air = {
      color: SCALES.air[at].color,
      value: SCALES.air[at].word,
      text: flags.length
        ? `Raised ${flags.map((f) => what[f.kind]).join(' and ')} near the pitch in ${name}.`
        : `The air near the pitch was ${at ? 'fair, below the levels set to protect plants' : 'clean'} in ${name}.`,
      steps: stepsAt('air', at),
      tag: {
        title: `Air in ${name}`,
        word: SCALES.air[at].word,
        color: SCALES.air[at].color,
        lines: [
          air.no2 != null && `Traffic fumes ${air.no2} µg/m³`,
          air.pm10 != null && `Dust ${air.pm10} µg/m³`,
          air.aot40 != null && `Ozone dose ${air.aot40}`
        ].filter(Boolean)
      }
    };
  }
  return layers;
}

// The pitch's own readings through the months, for the charts under the map
export function layerSeries({ kind, months, weather, air }) {
  return months.map((month) => {
    const w = weather[month];
    if (kind === 'rain') {
      const ok = w && w.rainMm !== null && w.rainMm !== undefined;
      return { month, value: ok ? w.rainMm : null, usual: ok ? usualRain(w) : null, partial: w?.complete === false };
    }
    if (kind === 'soil') {
      const ok = w && w.soilRoot !== null && w.soilRoot !== undefined;
      return { month, value: ok ? Math.round(w.soilRoot * 100) : null, usual: w?.soilRootNormal != null ? Math.round(w.soilRootNormal * 100) : null };
    }
    const a = air[month];
    return { month, value: a && a.hours ? airStep(a) : null };
  });
}
