// oramara/frontend/src/config/firstYear.js
// The first year, month by month: what to brew, how much seaweed to buy, how each batch is packed into
// 5 L and 20 L drums, what to sell, the stock left and the jobs that matter that month. Batch size comes
// from the level 1 plant model; drum prices from the shop (products.js). Sales figures are estimates.
import { COSTS, DEFAULTS, PRESETS, computePlant } from './factory.js';
import { PACKS } from './products.js';
import { PLAN_YEARS } from './factoryPlan.js';

export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const VAT = 1.23;
const price5 = PACKS.find((p) => p.id === '5l').price;
const price20 = PACKS.find((p) => p.id === '20l').price;

// Litres sold each month in year one (turf season March to October, peak April and May). Adds up to the
// year one figure in the ramp up plan.
const SALES_SHARE = [0, 0, 0.08, 0.15, 0.16, 0.14, 0.12, 0.12, 0.13, 0.1, 0, 0];
// Share of litres sold in 20 L drums; the rest in 5 L (estimate: clubs with several pitches buy 20 L)
const SHARE_20 = 0.7;
// Free sample drums for groundsmen and greenkeepers, and trial strips on pitches (5 L, 20 L)
const SAMPLES = [[0, 0], [30, 2], [10, 1], [5, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
// Litres kept back from each batch for the lab and a retained sample
const KEEP_BACK = 12;
// Stock to hold at the end of a month on top of next month's sales (litres)
const BUFFER = 100;

// Jobs and the objective for each month
const TASKS = [
  {
    objective: 'Two test batches made, packed and sent to the lab.',
    jobs: [
      'Buy the seaweed for 2 batches from a licensed harvester and keep the docket.',
      'Brew the 2 test batches together in the two IBCs.',
      'Pack them into 100 × 5 L and 35 × 20 L drums; most of the 5 L are free samples.',
      'Send samples to a lab: nutrients, pH, solids, heavy metals and microbes.',
      'Design the labels and the safety data sheet; set up batch numbers.',
      'Business name, VAT number, product and public liability insurance.',
      'Start the CE mark file: batch sheets, lab results, seaweed dockets.'
    ]
  },
  {
    objective: '15 clubs ordered for March, trial strips down on 3 pitches.',
    jobs: [
      'Lay trial strips on 3 pitches (your own club and two friendly clubs), with photos and a FieldFalcon scan before.',
      'Give 30 × 5 L sample drums to groundsmen and greenkeepers you know.',
      'Calls and visits before the season: aim for 15 clubs to order for March.',
      'Lab results back: fix the label strength and the dose rate.'
    ]
  },
  {
    objective: 'Season launched: 400 L sold to about 20 clubs.',
    jobs: [
      'Deliver the first orders yourselves and show each groundsman how to mix and spray.',
      'Follow up every sample drum from February.',
      'Get in front of county board grounds people and two or three golf courses.'
    ]
  },
  {
    objective: 'Peak month: 750 L sold, every March customer reordering.',
    jobs: [
      'FieldFalcon scans of the trial strips: before and after pictures for sales.',
      'Golf course visits with the trial results.',
      'Ask happy groundsmen for a quote and a photo for the website.'
    ]
  },
  {
    objective: 'Best month of the year: 800 L sold.',
    jobs: [
      'Repeat orders and season deals for the summer.',
      'Second round of samples to clubs that have not bought yet.'
    ]
  },
  {
    objective: '700 L sold; first clubs outside the county.',
    jobs: [
      'Summer stress message: seaweed for drought and heavy use.',
      'Stands at county finals and greenkeeper meetings.'
    ]
  },
  {
    objective: '600 L sold; keep customers through the summer.',
    jobs: [
      'Championship pitches: offer a mid season top up.',
      'Agricultural shows to meet farm buyers for later.'
    ]
  },
  {
    objective: '600 L sold; book autumn renovation work.',
    jobs: [
      'Autumn renovation and reseeding: seaweed to help new grass root.',
      'Talk to a distributor or co op about year two.',
      'Last brew of the year: enough for September and October.'
    ]
  },
  {
    objective: '650 L sold; year two customers lined up.',
    jobs: [
      'Offer next season up front at 15% off to lock in year two.',
      'Write up the trial results.'
    ]
  },
  {
    objective: 'Season closed: 5,000 L sold in the year.',
    jobs: [
      'Final deliveries and invoices.',
      'Ask every customer what worked and what did not.',
      'Clean and store the IBCs and bags for the winter.'
    ]
  },
  {
    objective: 'Year one reviewed; year two plan set.',
    jobs: [
      'Work out the real yield, cost a litre and margin from the batch sheets.',
      'Set year two prices and the season deals.',
      'Renew the seaweed agreement with the harvester for next year.'
    ]
  },
  {
    objective: 'Year two pre sold.',
    jobs: [
      'Pre season orders for year two (15,000 L).',
      'Decide when to build level 2, the small batch unit.',
      'Order drums and labels for the spring.'
    ]
  }
];

export function firstYear() {
  const v = { ...DEFAULTS, ...PRESETS.l1.values, level: 1 };
  const m = computePlant(v);
  const perBatch = m.batch.litres;
  const seaweedT = m.batch.seaweed / 1000;
  const kohKg = m.batch.koh;
  const yearLitres = PLAN_YEARS[0].litres;

  // Litres and drums sold each month
  const sales = SALES_SHARE.map((s) => {
    const litres = yearLitres * s;
    const d20 = Math.round((litres * SHARE_20) / 20);
    const d5 = Math.round((litres - d20 * 20) / 5);
    return { d5, d20, litres: d5 * 5 + d20 * 20 };
  });
  const out = (i) => sales[i].litres + SAMPLES[i][0] * 5 + SAMPLES[i][1] * 20;

  let stock = 0;
  let stock5 = 0;
  let stock20 = 0;
  const rows = [];
  for (let i = 0; i < 12; i++) {
    // January: the two test batches. Then brew so the end of the month covers next month plus a buffer.
    let batches;
    if (i === 0) batches = 2;
    else if (i >= 9) batches = 0;
    else {
      const need = out(i) + (i + 1 < 12 ? out(i + 1) : 0) + BUFFER - stock;
      batches = Math.max(0, Math.ceil(need / (perBatch - KEEP_BACK)));
    }
    const packed = batches * (perBatch - KEEP_BACK);
    // Packing: January is heavy on 5 L for samples; after that pack each batch to match what sells
    let p5;
    let p20;
    if (i === 0) {
      p5 = 100;
      p20 = Math.floor((packed - p5 * 5) / 20);
    } else {
      p20 = Math.floor((packed * SHARE_20) / 20);
      p5 = Math.floor((packed - p20 * 20) / 5);
    }
    const s = sales[i];
    const [g5, g20] = SAMPLES[i];
    stock5 += p5 - s.d5 - g5;
    stock20 += p20 - s.d20 - g20;
    stock = stock5 * 5 + stock20 * 20;
    const revenueInc = s.d5 * price5 + s.d20 * price20;
    const costs = batches * (seaweedT * DEFAULTS.seaweedPrice + kohKg * COSTS.kohEurPerKg) + p5 * COSTS.pack5 + p20 * COSTS.pack20;
    rows.push({
      month: MONTHS_LONG[i],
      batches,
      seaweedT: batches * seaweedT,
      made: batches * perBatch,
      p5,
      p20,
      sold5: s.d5,
      sold20: s.d20,
      soldL: s.litres,
      give5: g5,
      give20: g20,
      stock5,
      stock20,
      stock,
      revenueInc,
      revenueEx: revenueInc / VAT,
      costs,
      ...TASKS[i]
    });
  }
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return {
    rows,
    perBatch,
    seaweedPerBatch: seaweedT,
    price5,
    price20,
    totals: {
      batches: sum('batches'),
      seaweedT: sum('seaweedT'),
      made: sum('made'),
      soldL: sum('soldL'),
      sold5: sum('sold5'),
      sold20: sum('sold20'),
      give5: sum('give5'),
      give20: sum('give20'),
      revenueInc: sum('revenueInc'),
      revenueEx: sum('revenueEx'),
      costs: sum('costs')
    }
  };
}
