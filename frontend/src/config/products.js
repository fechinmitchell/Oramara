// oramara/frontend/src/config/products.js
// The product, pack sizes, uses and dose rates. Everything on the site reads from here.
// Oramara launches as a liquid concentrate first. Other formats are listed as coming later.
// PLACEHOLDERS: the dose rates, water rates and pack sizes below are not confirmed yet.
// Prices are set a little above the leading liquid seaweeds sold for sports turf (Dec 2026), as Oramara is a premium Irish product.
// Change them here once your own trials and supplier quotes set them and the whole site updates.

export const PRODUCT = {
  form: 'Liquid concentrate',
  status: 'Available now',
  ingredients: 'Liquid extract of seaweed harvested on the Atlantic coast of Ireland',
  storage: 'Store in a cool place out of direct sun and frost. Shake well before use.'
};

// Placeholder rates, in the units groundsmen and greenkeepers use: litres of product per hectare,
// sprayed in a set volume of water per hectare. Liquid seaweeds on the UK and Irish turf market
// are mostly labelled at 10 to 20 L per hectare in 300 to 400 L of water, every 2 to 4 weeks.
export const RATES = [
  {
    id: 'maintenance',
    name: 'Maintenance',
    litresPerHectare: 10,
    when: 'Every 2 to 4 weeks from March to October'
  },
  {
    id: 'recovery',
    name: 'Recovery',
    litresPerHectare: 20,
    when: 'After heavy use, drought, frost or renovation'
  }
];

// The default water volume, used where no sprayer is picked
export const RATE = {
  litresPerHectare: RATES[0].litresPerHectare,
  waterLitresPerHectare: 400
};

// ml of Oramara for every litre of water at the default rate
export const MIX_ML_PER_LITRE = (RATE.litresPerHectare * 1000) / RATE.waterLitresPerHectare;

// Prices in euro including VAT. price: null shows "Price to follow" on the site, quote: true shows "Price on request".
// unit: what the pack is called in copy, drum unless set. sprayer: the sprayer the product card shows the mix for.
// Market check, Dec 2026, inc VAT: SeaAction 5 L about €63, Vel Sea 20 L about €137, Prestige Green 20 L about €273.
export const PACKS = [
  {
    id: '5l',
    name: '5 L drum',
    litres: 5,
    bestFor: 'Single pitches, golf greens and small grounds',
    price: 69,
    sprayer: 'knapsack'
  },
  {
    id: '20l',
    name: '20 L drum',
    litres: 20,
    bestFor: 'Clubs with several pitches, golf courses and groundsmen',
    price: 249,
    sprayer: 'atv'
  },
  {
    id: 'ibc',
    name: '1,000 L IBC tank',
    unit: 'tank',
    litres: 1000,
    bestFor: 'Contractors, councils, estates, co-ops and big golf courses',
    price: null,
    quote: true,
    sprayer: 'boom'
  }
];

// From this many litres a season, the dose guide points people to the IBC tank
export const IBC_FROM_LITRES = 500;

// Shown under the product sizes
export const BULK_NOTE = 'Need several IBC tanks or deliveries through the season? Ask us for a quote.';

// Other formats are not made yet. Only the FAQ mentions them.
export const COMING_LATER_FORMATS = ['Soluble powder', 'Dose tablets'];

// Typical tank sizes and water volumes. People change both in the dose guide to match their own sprayer.
export const SPRAYERS = [
  { id: 'knapsack', name: 'Backpack sprayer', tankLitres: 15, waterPerHectare: 400, use: 'Goalmouths, greens, small areas' },
  { id: 'pedestrian', name: 'Walk behind sprayer', tankLitres: 50, waterPerHectare: 300, use: 'Greens and tees' },
  { id: 'atv', name: 'ATV or quad sprayer', tankLitres: 200, waterPerHectare: 300, use: 'Pitches and fairways' },
  { id: 'boom', name: 'Tractor boom sprayer', tankLitres: 600, waterPerHectare: 250, use: 'Several pitches or a whole course' }
];

// The dose guide's venues, split into the areas a groundsman or greenkeeper sprays separately.
// Sizes are typical, people change them in the guide. sprayer picks a default from SPRAYERS.
// on: ticked when the venue is first picked. sprays: a typical season at the maintenance rate.
export const VENUES = [
  {
    id: 'gaa',
    name: 'GAA',
    sprays: 8,
    zones: [
      { id: 'pitch', name: 'Playing pitch', note: 'About 145 m by 90 m', areaM2: 13000, sprayer: 'atv', on: true },
      { id: 'goalmouths', name: 'Goalmouths and squares', note: 'Extra spray on the worn ends', areaM2: 600, sprayer: 'knapsack', on: false },
      { id: 'surrounds', name: 'Surrounds and run offs', note: 'Sidelines and behind the goals', areaM2: 3000, sprayer: 'atv', on: false },
      { id: 'training', name: 'Training pitch', note: 'A smaller second field', areaM2: 8000, sprayer: 'atv', on: false }
    ]
  },
  {
    id: 'soccer',
    name: 'Soccer',
    sprays: 8,
    zones: [
      { id: 'pitch', name: 'Playing pitch', note: 'About 105 m by 68 m', areaM2: 7140, sprayer: 'atv', on: true },
      { id: 'goalmouths', name: 'Goalmouths', note: 'Extra spray on the worn ends', areaM2: 400, sprayer: 'knapsack', on: false },
      { id: 'runoffs', name: 'Run offs', note: 'Around the touchlines', areaM2: 1500, sprayer: 'atv', on: false },
      { id: 'training', name: 'Training pitch', note: 'A smaller second field', areaM2: 6000, sprayer: 'atv', on: false }
    ]
  },
  {
    id: 'rugby',
    name: 'Rugby',
    sprays: 8,
    zones: [
      { id: 'pitch', name: 'Field of play and in goal', note: 'About 120 m by 70 m', areaM2: 8400, sprayer: 'atv', on: true },
      { id: 'hotspots', name: 'Scrum and lineout areas', note: 'Extra spray where it wears most', areaM2: 1200, sprayer: 'knapsack', on: false },
      { id: 'runoffs', name: 'Run offs', note: 'Around the touchlines', areaM2: 2000, sprayer: 'atv', on: false },
      { id: 'training', name: 'Training pitch', note: 'A smaller second field', areaM2: 7000, sprayer: 'atv', on: false }
    ]
  },
  {
    id: 'golf',
    name: 'Golf',
    sprays: 10,
    zones: [
      { id: 'greens', name: 'Greens', note: '18 greens of about 550 m²', areaM2: 9900, sprayer: 'pedestrian', on: true },
      { id: 'tees', name: 'Tees', note: 'About 330 m² a hole', areaM2: 6000, sprayer: 'pedestrian', on: true },
      { id: 'approaches', name: 'Approaches and surrounds', note: 'The collars and aprons', areaM2: 15000, sprayer: 'atv', on: false },
      { id: 'fairways', name: 'Fairways', note: 'About 0.7 hectares a hole', areaM2: 120000, sprayer: 'boom', on: false }
    ]
  },
  {
    id: 'other',
    name: 'Other',
    sprays: 8,
    zones: [{ id: 'area', name: 'Your area', note: 'Lawns, parks, schools or estates', areaM2: 5000, sprayer: 'knapsack', on: true }]
  }
];

export const USES = [
  { id: 'gaa', name: 'GAA', detail: 'Full size pitch plus surrounds', areaHa: 1.3 },
  { id: 'soccer', name: 'Soccer', detail: 'Full pitch and run offs', areaHa: 0.75 },
  { id: 'rugby', name: 'Rugby', detail: 'Field of play and in goal areas', areaHa: 1.0 },
  { id: 'golf', name: 'Golf', detail: 'All 18 greens', areaHa: 1.0 }
];

export const COMING_SOON = ['Home lawns and gardens', 'Grassland and farms', 'Horticulture'];

// How much Oramara and water one full spray of an area takes
export function doseFor({ areaHa, litresPerHectare = RATE.litresPerHectare, waterPerHectare = RATE.waterLitresPerHectare }) {
  const litres = Math.round(areaHa * litresPerHectare * 10) / 10;
  const waterLitres = Math.round(areaHa * waterPerHectare);
  return { litres, waterLitres };
}

// How much Oramara goes in one tank of a sprayer, in ml
export function mixForTank(tankLitres, litresPerHectare = RATE.litresPerHectare, waterPerHectare = RATE.waterLitresPerHectare) {
  if (!waterPerHectare) return 0;
  return Math.round((tankLitres * litresPerHectare * 1000) / waterPerHectare);
}

// The area one tank covers, in m²
export function areaPerTank(tankLitres, waterPerHectare = RATE.waterLitresPerHectare) {
  if (!waterPerHectare) return 0;
  return Math.round((tankLitres / waterPerHectare) * 10000);
}

// The area one pack covers at the maintenance rate, in m²
export function areaPerPack(pack, litresPerHectare = RATE.litresPerHectare) {
  return Math.round((pack.litres / litresPerHectare) * 10000);
}

// The fewest drums that hold a given number of litres, biggest first. IBC tanks are quoted, so they are left out.
export function drumsFor(litres) {
  const sizes = PACKS.filter((p) => !p.quote).sort((x, y) => y.litres - x.litres);
  const big = sizes[0];
  const small = sizes[sizes.length - 1];
  let left = litres;
  const out = [];
  const nBig = Math.floor(left / big.litres);
  if (nBig) out.push({ pack: big, count: nBig });
  left -= nBig * big.litres;
  if (left > 0) {
    const nSmall = Math.ceil(left / small.litres);
    if (nSmall * small.litres >= big.litres) {
      if (out.length) out[0].count += 1;
      else out.push({ pack: big, count: 1 });
    } else out.push({ pack: small, count: nSmall });
  }
  return out;
}

export function formatVolume(ml) {
  if (ml < 1000) return `${ml} ml`;
  const litres = Math.round(ml / 100) / 10;
  return `${litres.toLocaleString()} L`;
}

export function formatArea(m2) {
  if (m2 >= 10000) return `${Math.round(m2 / 1000) / 10} hectares`;
  return `${m2.toLocaleString()} m²`;
}

export function priceLabel(pack) {
  if (pack.quote) return 'Price on request';
  return pack.price == null ? 'Price to follow' : `€${pack.price}`;
}

export function perLitreLabel(pack) {
  return pack.price == null ? '' : `€${(pack.price / pack.litres).toFixed(2)} a litre`;
}

// Cost of a set of drums from drumsFor, or null while prices are not set
export function drumsCost(drums) {
  if (drums.some((d) => d.pack.price == null)) return null;
  return drums.reduce((sum, d) => sum + d.count * d.pack.price, 0);
}

// Season plans on the pricing section. litres: a typical season at the maintenance rate, from the dose guide.
// Pay as you go buys the same drums when needed. Monthly spreads the season over March to October with a discount.
// Up front pays the season in one go for a bigger discount and includes a year of FieldFalcon.
// The discounts are placeholders until the real cost per litre is known.
export const SEASON_MONTHS = 8;
export const MONTHLY_DISCOUNT = 0.1;
export const UPFRONT_DISCOUNT = 0.15;

export const PLANS = [
  { id: 'pitch', name: 'One pitch', detail: 'A full size GAA, soccer or rugby pitch, 8 sprays', litres: 100 },
  { id: 'club', name: 'Two pitches', detail: 'A main pitch plus a training pitch or surrounds, 8 sprays', litres: 200 },
  { id: 'golf', name: 'Golf greens and tees', detail: '18 greens and tees, 10 sprays', litres: 160 }
];

function roundTo5(n) {
  return Math.round(n / 5) * 5;
}

// Season prices for a plan, or null while drum prices are not set
export function planPrices(plan) {
  const drums = drumsFor(plan.litres);
  const season = drumsCost(drums);
  if (season == null) return null;
  return {
    drums,
    season,
    monthly: roundTo5((season * (1 - MONTHLY_DISCOUNT)) / SEASON_MONTHS),
    upfront: roundTo5(season * (1 - UPFRONT_DISCOUNT))
  };
}

// The lowest monthly price across the plans, shown as "from" in reports and the portal
export const SUBSCRIPTION_FROM = Math.min(...PLANS.map((p) => planPrices(p)?.monthly ?? Infinity));
