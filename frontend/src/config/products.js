// oramara/frontend/src/config/products.js
// The product, pack sizes, uses and dose rates. Everything on the site reads from here.
// Oramara launches as a liquid concentrate first. Other formats are listed as coming later.
// PLACEHOLDERS: the dose rate, water rate, pack sizes and prices below are not confirmed yet.
// Change them here once your own trials and supplier quotes set them and the whole site updates.

export const PRODUCT = {
  form: 'Liquid concentrate',
  status: 'Available now',
  ingredients: 'Liquid extract of seaweed harvested on the Atlantic coast of Ireland',
  storage: 'Store in a cool place out of direct sun and frost. Shake well before use.'
};

// Placeholder rate: 10 L of Oramara per hectare in 400 L of water.
// That works out at 25 ml of Oramara for every litre of water in the tank.
export const RATE = {
  litresPerHectare: 10,
  waterLitresPerHectare: 400
};

export const MIX_ML_PER_LITRE = (RATE.litresPerHectare * 1000) / RATE.waterLitresPerHectare;

// price: null shows "Price to follow" on the site until real prices are set
export const PACKS = [
  {
    id: '5l',
    name: '5 L drum',
    litres: 5,
    bestFor: 'Single pitches, golf greens and small grounds',
    price: null
  },
  {
    id: '20l',
    name: '20 L drum',
    litres: 20,
    bestFor: 'Clubs with several pitches, golf courses and groundsmen',
    price: null
  }
];

// Bigger volumes for councils, contractors and large estates are quoted on request.
export const BULK_NOTE = 'Larger volumes for contractors, councils and estates on request.';

// Other formats are not made yet. They show as coming later.
export const COMING_LATER_FORMATS = ['Soluble powder', 'Dose tablets'];

export const SPRAYERS = [
  { id: 'knapsack', name: 'Knapsack sprayer', tankLitres: 15 },
  { id: 'pedestrian', name: 'Pedestrian or ATV sprayer', tankLitres: 100 },
  { id: 'boom', name: 'Tractor boom sprayer', tankLitres: 600 }
];

export const USES = [
  { id: 'gaa', name: 'GAA', detail: 'Full size pitch plus surrounds', areaHa: 1.3 },
  { id: 'soccer', name: 'Soccer', detail: 'Full pitch and run offs', areaHa: 0.75 },
  { id: 'rugby', name: 'Rugby', detail: 'Field of play and in goal areas', areaHa: 1.0 },
  { id: 'golf', name: 'Golf', detail: 'All 18 greens', areaHa: 1.0 }
];

export const COMING_SOON = ['Home lawns and gardens', 'Grassland and farms', 'Horticulture'];

// How much Oramara and water one full spray of an area takes
export function doseFor({ areaHa }) {
  const litres = Math.round(areaHa * RATE.litresPerHectare * 10) / 10;
  const waterLitres = Math.round(areaHa * RATE.waterLitresPerHectare);
  return { litres, waterLitres };
}

// How much Oramara goes in one tank of a sprayer, in ml
export function mixForTank(tankLitres) {
  return Math.round(tankLitres * MIX_ML_PER_LITRE);
}

// The area one tank covers, in m²
export function areaPerTank(tankLitres) {
  return Math.round((tankLitres / RATE.waterLitresPerHectare) * 10000);
}

// The area one pack covers, in m²
export function areaPerPack(pack) {
  return Math.round((pack.litres / RATE.litresPerHectare) * 10000);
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
  return pack.price == null ? 'Price to follow' : `€${pack.price}`;
}
