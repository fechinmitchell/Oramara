// oramara/frontend/src/config/pitchJobs.js
// This week's jobs for a pitch: up to three plain jobs, each tied to a named part of the pitch,
// worked out from the free map (goalmouth scores and weak areas), the time of year and the rain.
// Simple rules, no AI and no API calls, so showing jobs costs nothing however many people look.

const WET_MM = 110;
const DRY_MM = 50;
const WEAK_GOAL = 70; // a goalmouth under this score gets a job
const GOAL_GAP = 8; // or one well behind the pitch as a whole

// Growing weather: at least 8°C on average, or April to October when the temperature is not known
function isGrowing(month, tempC) {
  if (tempC !== null && tempC !== undefined) return tempC >= 8;
  const m = Number(String(month).slice(5, 7));
  return m >= 4 && m <= 10;
}

// A weak area's name in pitch words, from its place on the pitch (thirds along and across)
export function areaName(z) {
  if (z.row === 1 && z.col === 1) return 'Centre of the pitch';
  const [end, side] = String(z.label || '').split(', ');
  if (z.row === 1) return `${(side || 'one').replace(' side', '').replace(/^./, (c) => c.toUpperCase())} sideline, halfway`;
  if (z.col === 1) return `${end} goalmouth area`;
  return `${end}, ${(side || '').replace(' side', '')} corner`;
}

function goalmouthJob(gm, growing, wet) {
  const fix = growing
    ? 'Fork it, fill the divots with divot mix and overseed the bare bits.'
    : 'Fill the divots with divot mix and keep off it when water lies on top.';
  return {
    where: `${gm.label.replace(' end', '')} end goalmouth`,
    what: `${fix} Keep warm ups and shooting drills out of the square${wet ? ' until it firms up' : ''}, and rotate kick outs along the 13 metre line.`,
    why: `Scored ${gm.score} against ${gm.pitchScore} for the pitch as a whole.`,
    goalId: gm.id
  };
}

function areaJob(z, growing, wet, ai) {
  const where = areaName(z);
  let what;
  if (z.edge) {
    what = 'Most of the wear is along the edge, where warm ups, walkers and subs gather. Move warm ups to the far side or off the pitch for a few weeks.';
  } else if (z.row === 1 && z.col === 1) {
    what = growing
      ? 'Move training drills away from the centre, spike it to let air in and overseed the thin turf.'
      : 'Move training drills away from the centre and keep machines off it until the ground firms up.';
  } else if (z.col === 1) {
    what = growing
      ? 'Fork it, overseed the thin turf and keep warm ups out of the square.'
      : 'Fill the divots and keep warm ups out of the square while the grass is not growing.';
  } else {
    what = wet
      ? 'Corners often hold water. Walk it after rain and spike it once it firms up.'
      : 'Corners are often shaded or hold water. Walk it and check before doing more.';
  }
  // A closer read from the full report, when there is one
  if (ai?.actions?.[0]) what = ai.actions[0];
  return { where, what, why: `${z.stressedPct}% of this area looks weak next to the rest of the pitch.`, zone: z };
}

function weatherJob(month, rainMm, growing) {
  const m = Number(String(month).slice(5, 7));
  if (rainMm > WET_MM) {
    return { where: 'Whole pitch', what: 'A wet spell. Keep training off the goalmouths and centre and keep heavy machines off until it firms up.', why: `${rainMm} mm of rain fell near you that month.` };
  }
  if (rainMm !== null && rainMm !== undefined && rainMm < DRY_MM && growing) {
    return { where: 'Whole pitch', what: 'A dry spell. Raise the mowing height and water the worn areas in the evening if you can.', why: `Only ${rainMm} mm of rain fell near you that month.` };
  }
  if (m === 9 || m === 10) return { where: 'Whole pitch', what: 'Autumn renovation window: scarify, aerate and overseed while the soil is still warm.', why: 'Best time of year for it.' };
  if (m === 3 || m === 4) return { where: 'Whole pitch', what: 'Light first cut, then overseed thin areas once the soil warms above 8°C.', why: 'Start of the growing season.' };
  if (m >= 5 && m <= 8) return { where: 'Whole pitch', what: 'Mow little and often and repair the goalmouths straight after each match.', why: 'Peak growing season.' };
  return { where: 'Whole pitch', what: 'Stay off it when waterlogged or frozen and brush off worm casts on dry days.', why: 'Grass is barely growing this time of year.' };
}

// pitchScore: the main pitch's score. goals: goalmouth parts ({ label, score }). zones: weak areas from the map.
// aiZones: the full report's notes per zone, if any. Returns up to three jobs, most useful first.
export function jobsFor({ pitchScore, goals = [], zones = [], aiZones = [], month, rainMm = null, tempC = null }) {
  const growing = isGrowing(month, tempC);
  const wet = rainMm > WET_MM;
  const jobs = [];

  const weakGoals = goals
    .filter((g) => g.score < WEAK_GOAL || g.score <= pitchScore - GOAL_GAP)
    .sort((a, b) => a.score - b.score)
    .map((g) => goalmouthJob({ ...g, pitchScore }, growing, wet));
  jobs.push(...weakGoals);

  for (const z of zones) {
    // the goalmouth boxes already cover the end of the pitch in the middle
    if (weakGoals.length && z.row !== 1 && z.col === 1) continue;
    jobs.push(areaJob(z, growing, wet, aiZones.find((x) => x.letter === z.letter)));
  }

  if (jobs.length < 3 && month) jobs.push(weatherJob(month, rainMm, growing));
  return jobs.slice(0, 3);
}
