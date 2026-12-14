// oramara/frontend/src/config/yearPlan.js
// Five year plan, year by year and month by month: batches, seaweed, drums filled and sold, revenue,
// every cost, profit, cash and what to buy when. Litres sold follow the ramp up (factoryPlan.js); batch
// sizes, seaweed, KOH and energy come from the plant model for that year's level; drum prices from the
// shop (products.js). Everything not from the model or the shop is an estimate.
import { COSTS, DEFAULTS, HEAT_SOURCES, PRESETS, computePlant } from './factory.js';
import { PACKS } from './products.js';
import { PLAN_YEARS } from './factoryPlan.js';

export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const VAT = 1.23;
const PRICE5 = PACKS.find((p) => p.id === '5l').price;
const PRICE20 = PACKS.find((p) => p.id === '20l').price;
const IBC_EUR_PER_L = DEFAULTS.ibcPrice; // ex VAT, wholesale
const SEAWEED_EUR_T = DEFAULTS.seaweedPrice;

// Share of each year's litres sold in each month: turf season March to October, peak April and May
const SALES_SHARE = [0, 0, 0.08, 0.15, 0.16, 0.14, 0.12, 0.12, 0.13, 0.1, 0, 0];
// Of the litres sold in drums, the share in 20 L drums; the rest go in 5 L
const SHARE_20 = 0.7;
// Litres kept back from every batch for the lab and a retained sample
const KEEP_BACK = 12;
// Freight to the customer, euro a litre: courier or own van for drums, a pallet for an IBC
const FREIGHT_DRUM = 0.2;
const FREIGHT_IBC = 0.05;

const YEAR1_MONTHS = [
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

// What changes year to year. cap is the most batches you can brew in a week with the kit you have.
const YEARS = [
  {
    year: 1,
    level: 1,
    cap: 2,
    discount: 0,
    shareIbc: 0,
    samples: [[0, 0], [30, 2], [10, 1], [5, 0]],
    tests: [2],
    fixed: { lab: 3000, insurance: 1500, shed: 500, marketing: 3000, admin: 1500, rules: 0, wages: 0 },
    buys: [{ month: 0, what: 'Level 1 kit: four IBCs with lids, two brewing bags, shredder, hoist, pump and bag filter, scales, pH meter, refractometer and KOH safety kit', cost: 8000 }],
    objectives: [
      'Prove it works: two test batches in January, lab results by mid February, trial strips on 3 pitches.',
      'Sell 5,000 L to about 40 clubs and a few golf courses in Galway and Mayo.',
      'Keep a record of every batch for the CE mark file.',
      'Pre sell year two before December.'
    ]
  },
  {
    year: 2,
    level: 1,
    cap: 2,
    discount: 0.08,
    shareIbc: 0.1,
    samples: [[0, 0], [20, 0], [10, 0]],
    fixed: { lab: 3000, insurance: 1800, shed: 600, marketing: 5000, admin: 1500, rules: 3000, wages: 0 },
    buys: [{ month: 1, what: 'Spare brewing bags, a drum filling tap on a scale and a stock of drums and labels', cost: 1200 }],
    objectives: [
      'Sell 15,000 L across Connacht, about 120 clubs and courses.',
      'Finish the CE mark technical file and declaration of conformity.',
      'First IBC customers: councils and contractors.',
      'Season up front deals for year three.'
    ],
    seasons: [
      ['Jan to Feb', 'Pre season calls to every year one customer; renew the seaweed agreement; brew from February.'],
      ['Mar to May', 'Peak season: deliveries, reorders and two shows; trial results on the website.'],
      ['Jun to Aug', 'Golf courses and summer stress; first council or contractor IBC orders.'],
      ['Sep to Oct', 'Autumn renovation sales; sign the first distributor or co op for year three.'],
      ['Nov to Dec', 'Review costs and yield; set year three prices; pre sell season deals.']
    ]
  },
  {
    year: 3,
    level: 1,
    cap: 4,
    discount: 0.12,
    shareIbc: 0.15,
    samples: [[0, 0], [20, 0], [10, 0]],
    fixed: { lab: 4000, insurance: 2500, shed: 800, marketing: 8000, admin: 2000, rules: 0, wages: 0 },
    buys: [
      { month: 0, what: 'Two more IBCs with bags and lids, so you can brew 4 a week', cost: 1200 },
      { month: 9, what: 'Level 2: used 3 m³ jacketed dairy vat with agitator and a 60 kW boiler', cost: 40000 },
      { month: 10, what: 'Level 2: wash tub, wet grinder, press, plate cooler, drum filler and controller', cost: 40000 },
      { month: 11, what: 'Level 2: rent a 200 m² unit and fit it out (drains, bunds, power, lab bench)', cost: 20000 }
    ],
    objectives: [
      'Sell 40,000 L across the west of Ireland with the first distributor.',
      'Brew up to 4 IBCs a week through the peak.',
      'Pay for level 2 (about €100k) from the profit of years one to three.',
      'Have level 2 ready to run by January.'
    ],
    seasons: [
      ['Jan to Feb', 'Two more IBCs set up; brew ahead for the peak; distributor training.'],
      ['Mar to May', 'Brew 4 IBCs a week; deliveries through the distributor and direct.'],
      ['Jun to Aug', 'Find and agree the level 2 unit; price used dairy vats and a boiler.'],
      ['Sep to Oct', 'Buy the vat and boiler; order the press, grinder and filler.'],
      ['Nov to Dec', 'Fit out the unit and commission level 2; trial batches before Christmas.']
    ]
  },
  {
    year: 4,
    level: 2,
    cap: 2,
    discount: 0.15,
    shareIbc: 0.25,
    samples: [[0, 0], [20, 0], [10, 0]],
    fixed: { lab: 6000, insurance: 5000, shed: 12000, marketing: 15000, admin: 3000, rules: 2000, wages: 67500 },
    buys: [{ month: 2, what: 'Used forklift, pallet racking and a second storage tank', cost: 12000 }],
    objectives: [
      'Sell 90,000 L nationally with two or three distributors.',
      'Hire the first operator and a part time helper.',
      'Run the full hot recipe for an 8% extract.',
      'First farm and horticulture customers.'
    ],
    seasons: [
      ['Jan to Feb', 'Hire and train the operator; first full batches in the vat; switch the label to the 8% product.'],
      ['Mar to May', 'Two brew days a week; distributors in most counties.'],
      ['Jun to Aug', 'Farm and horticulture trials; county board contracts.'],
      ['Sep to Oct', 'Autumn renovation; own label talks for year five.'],
      ['Nov to Dec', 'Plan year five: 160,000 L, near the top of level 2.']
    ]
  },
  {
    year: 5,
    level: 2,
    cap: 2,
    discount: 0.18,
    shareIbc: 0.35,
    samples: [[0, 0], [20, 0], [10, 0]],
    fixed: { lab: 8000, insurance: 6000, shed: 12000, marketing: 20000, admin: 3000, rules: 2000, wages: 67500 },
    buys: [{ month: 6, what: 'Level 3: design, planning permission and a site deposit', cost: 60000 }],
    objectives: [
      'Sell 160,000 L: most counties, big golf clubs on season contracts, first own label deal.',
      'Run level 2 at about 85% of what it can make.',
      'Plan and finance level 3 (€1.2m to €2.6m) to build over the winter.'
    ],
    seasons: [
      ['Jan to Feb', 'Pre season contracts with county boards and golf groups.'],
      ['Mar to May', 'Brew ahead through the peak; the vat is near full.'],
      ['Jun to Aug', 'Level 3 design and planning; talk to banks, Údarás and Enterprise Ireland.'],
      ['Sep to Oct', 'First export samples to the UK; own label launch.'],
      ['Nov to Dec', 'Order level 3 kit; finance about two thirds from loans and grants.']
    ],
    note: 'Level 3 costs €1.2m to €2.6m and is built over the winter after year five: about a third from cash, the rest from bank finance and Údarás or Enterprise Ireland grants.'
  }
];

// One batch at a level, from the plant model
function batchFor(level) {
  const v = { ...DEFAULTS, ...PRESETS[`l${level}`].values, level };
  const m = computePlant(v);
  const heat = HEAT_SOURCES[v.heatSource];
  return {
    litres: m.batch.litres,
    seaweedT: m.batch.seaweed / 1000,
    kohKg: m.batch.koh,
    energy: m.batch.elecKWhBatch * COSTS.electricityEurPerKWh + (v.heatSource === 'electric' ? 0 : (m.batch.heatKWh / heat.efficiency) * heat.eurPerKWh),
    weeks: v.weeksPerYear
  };
}

function simulateYear(y, openStock) {
  const b = batchFor(y.level);
  const target = PLAN_YEARS.find((p) => p.year === y.year).litres;
  const net = b.litres - KEEP_BACK;
  const monthCap = Math.floor(y.cap * 4.33);

  // Sales each month: whole IBCs first, the rest split into 20 L and 5 L drums
  const sales = SALES_SHARE.map((s) => {
    const litres = target * s;
    const ibc = Math.round((litres * y.shareIbc) / 1000);
    const drumL = Math.max(0, litres - ibc * 1000);
    const d20 = Math.round((drumL * SHARE_20) / 20);
    const d5 = Math.max(0, Math.round((drumL - d20 * 20) / 5));
    return { ibc, d20, d5, litres: ibc * 1000 + d20 * 20 + d5 * 5 };
  });
  const samples = MONTHS_LONG.map((_, i) => y.samples[i] || [0, 0]);
  const out = sales.map((s, i) => s.litres + samples[i][0] * 5 + samples[i][1] * 20);

  // First pass: brew a month ahead to cover next month plus a little spare
  const batches = new Array(12).fill(0);
  let stock = openStock;
  for (let i = 0; i < 12; i++) {
    if (y.tests && y.tests[i] != null) batches[i] = y.tests[i];
    else if (i < 9) {
      const next = i + 1 < 12 ? out[i + 1] : 0;
      const need = out[i] + next + Math.max(100, next * 0.1) - stock;
      batches[i] = Math.max(0, Math.ceil(need / net));
    }
    stock += batches[i] * net - out[i];
  }
  // Second pass: no month over what the kit can brew, so brew earlier instead
  for (let i = 11; i > 0; i--) {
    if (batches[i] > monthCap) {
      batches[i - 1] += batches[i] - monthCap;
      batches[i] = monthCap;
    }
  }

  // Third pass: the months, with drums filled to order from bulk stock
  const rows = [];
  stock = openStock;
  let ready5 = 0;
  let ready20 = 0;
  for (let i = 0; i < 12; i++) {
    const s = sales[i];
    const [g5, g20] = samples[i];
    let f5 = Math.max(0, s.d5 + g5 - ready5);
    let f20 = Math.max(0, s.d20 + g20 - ready20);
    if (y.year === 1 && i === 0) {
      // The test batches go straight into drums, mostly 5 L for samples
      f5 = 100;
      f20 = 35;
    }
    ready5 += f5 - s.d5 - g5;
    ready20 += f20 - s.d20 - g20;
    stock += batches[i] * net - out[i];
    const fillIbc = s.ibc;
    const revenue = ((s.d5 * PRICE5 + s.d20 * PRICE20) / VAT) * (1 - y.discount) + s.ibc * 1000 * IBC_EUR_PER_L;
    const materials = batches[i] * (b.seaweedT * SEAWEED_EUR_T + b.kohKg * COSTS.kohEurPerKg);
    const packaging = f5 * COSTS.pack5 + f20 * COSTS.pack20 + fillIbc * COSTS.packIbc;
    const energy = batches[i] * b.energy;
    const freight = (s.d5 * 5 + s.d20 * 20) * FREIGHT_DRUM + s.ibc * 1000 * FREIGHT_IBC;
    rows.push({
      month: MONTHS_LONG[i],
      batches: batches[i],
      seaweedT: batches[i] * b.seaweedT,
      made: batches[i] * b.litres,
      f5,
      f20,
      fIbc: fillIbc,
      give5: g5,
      give20: g20,
      sold5: s.d5,
      sold20: s.d20,
      soldIbc: s.ibc,
      soldL: s.litres,
      stock,
      revenue,
      variable: materials + packaging + energy + freight,
      materials,
      packaging,
      energy,
      freight,
      buys: y.buys.filter((x) => x.month === i),
      ...(y.year === 1 ? YEAR1_MONTHS[i] : {})
    });
  }

  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const fixed = y.fixed;
  const costLines = [
    { name: 'Seaweed and KOH', value: sum('materials') },
    { name: 'Drums, labels and IBCs', value: sum('packaging') },
    { name: 'Power and heat', value: sum('energy') },
    { name: 'Delivery to customers', value: sum('freight') },
    { name: 'Lab tests', value: fixed.lab },
    { name: 'Insurance', value: fixed.insurance },
    { name: y.level === 1 ? 'Farm shed power and water' : 'Unit rent, rates and utilities', value: fixed.shed },
    { name: 'Samples, shows, website and travel', value: fixed.marketing },
    { name: 'Accountant and admin', value: fixed.admin },
    { name: 'CE mark file and registrations', value: fixed.rules },
    { name: 'Wages (staff, not the owners)', value: fixed.wages }
  ].filter((l) => l.value > 0);
  const revenue = sum('revenue');
  const costs = costLines.reduce((a, l) => a + l.value, 0);
  const kit = y.buys.reduce((a, x) => a + x.cost, 0);
  return {
    ...y,
    batch: b,
    rows,
    costLines,
    revenue,
    costs,
    profit: revenue - costs,
    kit,
    closeStock: stock,
    totals: {
      batches: sum('batches'),
      seaweedT: sum('seaweedT'),
      made: sum('made'),
      soldL: sum('soldL'),
      sold5: sum('sold5'),
      sold20: sum('sold20'),
      soldIbc: sum('soldIbc'),
      give: rows.reduce((a, r) => a + r.give5 + r.give20, 0),
      batchesWeek: sum('batches') / b.weeks
    }
  };
}

// All five years in order, with stock and cash carried from one year to the next
export function fiveYears() {
  let stock = 0;
  let cash = 0;
  return YEARS.map((y) => {
    const r = simulateYear(y, stock);
    stock = r.closeStock;
    cash += r.profit - r.kit;
    return { ...r, cash };
  });
}

export const PLAN_PRICES = { price5: PRICE5, price20: PRICE20, ibc: IBC_EUR_PER_L, seaweed: SEAWEED_EUR_T, keepBack: KEEP_BACK };
