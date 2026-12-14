// oramara/frontend/src/config/factoryPlan.js
// A realistic ramp up for Oramara: litres sold each year, which factory level makes them, how many
// batches a week that takes and when the next level has to be built. Sales numbers are our estimates
// for a new turf product; litres per batch and weeks a year come from the plant model (GROWTH).
import { GROWTH } from './factory.js';

// Litres sold each year and why. Early years are slow on purpose: trials, word of mouth, one county
// at a time. Growth then comes from distributors, golf, farms and export.
export const PLAN_YEARS = [
  { year: 1, litres: 5000, who: 'Trials on your own and friendly pitches, then the first 30 to 50 clubs and a few golf courses in Galway and Mayo.' },
  { year: 2, litres: 15000, who: 'Trial results and word of mouth; about 120 clubs and courses across Connacht.' },
  { year: 3, litres: 40000, who: 'The whole west of Ireland and the first distributor or co op.' },
  { year: 4, litres: 90000, who: 'National reach through two or three distributors; first farm and horticulture customers.' },
  { year: 5, litres: 160000, who: 'Most counties covered, county boards and big golf clubs on season contracts.' },
  { year: 6, litres: 350000, who: 'Own label deals and the first export to the UK.' },
  { year: 7, litres: 600000, who: 'UK distributors, farm sales growing faster than turf.' },
  { year: 8, litres: 1200000, who: 'UK and northern Europe, agriculture now the biggest market.' },
  { year: 10, litres: 3000000, who: 'Europe wide, 15% concentrate cuts freight.' },
  { year: 12, litres: 8000000, who: 'Contracts with big growers and fertiliser blenders.' },
  { year: 15, litres: 15000000, who: 'Global sales, powder for far export.' },
  { year: 20, litres: 85000000, who: 'Several plants on different coasts, a full product range.' }
];

// Share of a year's sales in each month. Turf sales run March to October.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SALES_SHARE = [0, 0, 0.08, 0.15, 0.16, 0.14, 0.12, 0.12, 0.13, 0.1, 0, 0];

// Realised price after discounts and distributor margin, as a share of the level's list price (estimate)
const REALISED = 0.75;
// Run a level up to about 85% full before the next one is needed (estimate)
const FULL = 0.85;

// Smallest level that can make these litres at no more than 85% of its capacity
export const levelFor = (litres) => GROWTH.find((g) => g.capacityL * FULL >= litres) || GROWTH[GROWTH.length - 1];

export function planRows() {
  return PLAN_YEARS.map((y, i) => {
    const g = levelFor(y.litres);
    const next = PLAN_YEARS[i + 1];
    const nextLevel = next ? levelFor(next.litres) : g;
    const batchesWeek = y.litres / g.litresPerBatch / g.weeksPerYear;
    return {
      ...y,
      level: g.level,
      levelName: g.name,
      batchesWeek,
      fullPct: (y.litres / g.capacityL) * 100,
      revenue: y.litres * g.price * REALISED,
      build: nextLevel.level > g.level ? nextLevel : null
    };
  });
}

// Month by month for one plan year: litres sold, litres made a month ahead (and test batches before the
// first season), batches in the month and IBCs or batches a week
export function seasonRows(planYear) {
  const y = PLAN_YEARS.find((x) => x.year === planYear) || PLAN_YEARS[0];
  const g = levelFor(y.litres);
  const sold = SALES_SHARE.map((s) => y.litres * s);
  // Make each month what sells the month after; the cold steep takes a week, so brew ahead
  const made = sold.map((_, i) => (i < 11 ? sold[i + 1] : 0));
  const trials = planYear === 1 ? [1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] : SALES_SHARE.map(() => 0);
  return MONTHS.map((m, i) => {
    // Whole batches only: you cannot brew part of an IBC or a vat
    const batches = Math.ceil(made[i] / g.litresPerBatch - 0.05) + trials[i];
    return { month: m, sold: sold[i], made: batches * g.litresPerBatch, batches, perWeek: batches / 4.33, trial: trials[i] };
  });
}

export const PLAN_NOTES = { realised: REALISED, full: FULL, levelFor };
