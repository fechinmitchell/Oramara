// oramara/frontend/src/config/factory.js
// The first Oramara seaweed biostimulant factory: process model, machines, controls, shed, costs and sources.
// Everything on the admin Factory page reads from here, so change a figure once and the page updates.
// Each figure is marked as sourced (with a number from SOURCES) or as an estimate. Estimates are our
// engineering judgement and need a supplier quote or a trial batch before money is spent.

// ---------------------------------------------------------------------------
// Sources, numbered so the page can cite them as [1], [2] and so on
// ---------------------------------------------------------------------------
export const SOURCES = [
  {
    id: 1,
    title: 'Shukla et al. (2019) Ascophyllum nodosum based biostimulants: sustainable applications in agriculture for the stimulation of plant growth, stress tolerance and disease management. Frontiers in Plant Science 10:655',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6548832',
    used: 'Alkaline hydrolysis with NaOH or KOH at 70 to 100 °C is the most widely used industrial process (Maxicrop, Seasol and Acadian). Acid route 40 to 50 °C for 30 minutes. Composition of dried Ascophyllum: alginic acid 28%, fucoidans 11.6%, mannitol 7.5%, laminarin 4.5%, ash 18.6%.'
  },
  {
    id: 2,
    title: 'Trends in seaweed extract based biostimulants: manufacturing process and beneficial effect on soil plant systems. Plants (2020) 9(3):359',
    url: 'https://www.mdpi.com/2223-7747/9/3/359',
    used: 'Industrial extraction heats the biomass with potassium or sodium hydroxide in pressurised or open reaction vessels. Enzyme extraction took over 12 hours. Cold cell burst is used for Ecklonia maxima (Kelpak).'
  },
  {
    id: 3,
    title: 'USDA AMS (2025) Aquatic Plant Extracts, Technical Report for crops',
    url: 'https://www.ams.usda.gov/sites/default/files/media/2025-LS_TR-AquaticPlantExtracts_Crops_Final_508.pdf',
    used: 'Organic rules limit the alkali to the amount needed for extraction; an extract counts as potassium fortified when plant material to KOH is below 3.2 to 1. Typical pH of alkaline extracts 7 to 10. Reaction temperature can be raised by pressurising the vessel, or the seaweed liquefied at ambient pressure.'
  },
  {
    id: 4,
    title: 'Irish Farmers Journal: Making a success of seaweed (Oileán Glas Teoranta, Kilcar, Co Donegal)',
    url: 'https://www.farmersjournal.ie/making-a-success-of-seaweed-473891',
    used: 'An Irish Ascophyllum biostimulant plant: capacity 110 t of seaweed a week, averages 70 to 90 t, 28 staff. Steps are screening, triple washing, chopping, shredding and decanting. The liquid goes through an evaporator and the solids are dried and bagged as animal feed. Low temperature process of about 30 hours. Sold as 8% and 15% liquid.'
  },
  {
    id: 5,
    title: 'NUI Galway PhD thesis, extraction scale up carried out in the OGT factory, Kilcar',
    url: 'https://researchrepository.universityofgalway.ie/server/api/core/bitstreams/19747abc-f09d-4738-ba90-bd0fe835ce02/content',
    used: 'Fresh Ascophyllum washed in fresh water and cut to about 1 mm pieces. Scale up: 100 kg fresh seaweed into 300 L water at 65 °C in a stirred, temperature controlled tank for 7 hours. Temperature fell to 47 °C on loading and took 2 hours to recover. Final solids 3.3% with water only.'
  },
  {
    id: 6,
    title: 'US 9,854,810 B2: Process to elaborate a biostimulant based on seaweeds',
    url: 'https://patents.google.com/patent/US9854810',
    used: 'Fresh seaweed milled to 5 to 10 mm. Alkaline digestion with 45 to 50 kg KOH per tonne of fresh seaweed (3% to 6% of fresh weight) at 70 to 82 °C for 120 to 150 minutes, liquid to solid 2 to 1, pH 8.5 to 14, filtered to a final 50 mesh. Viscosity 400 to 600 cP.'
  },
  {
    id: 7,
    title: 'WO 2012/123422 A2: Method for processing seaweed',
    url: 'https://patents.google.com/patent/WO2012123422A2/en',
    used: 'Fresh seaweed in 0.3% to 1.5% KOH, 1 to 4 up to 1 to 8 seaweed to liquid, separated by pressing; the KOH liquor can be reused about three times. Pressed solids hold 40% to 50% moisture.'
  },
  {
    id: 8,
    title: 'USDA AMS petition, BioAtlantis Ltd (Tralee): seaweed extract',
    url: 'https://www.ams.usda.gov/sites/default/files/media/seaweed%20extract.pdf',
    used: 'An Irish fresh seaweed extract made with mild acid, centrifuged to remove insolubles and neutralised with KOH. Specific gravity about 1.2. Ascophyllum extract 10% to 20% organic and 5% to 15% inorganic solids.'
  },
  {
    id: 9,
    title: 'Údarás na Gaeltachta: Conamara seaweed company Arramara Teo now owned by Acadian Seaplants',
    url: 'https://udaras.ie/en/news/conamara-seaweed-company-arramara-teo-now-owned-by-acadian-seaplants-limited',
    used: 'Arramara (Kilkieran) employs 20 people, buys from over 300 harvesters and dries and mills the seaweed. Acadian made an initial €2 million investment.'
  },
  {
    id: 10,
    title: 'Galway Bay FM (20 Feb 2023): Prices being paid for seaweed in Connemara have rocketed',
    url: 'https://galwaybayfm.ie/galway-bay-fm-news-desk/prices-being-paid-for-seaweed-in-connemara-have-rocketed-in-recent-weeks-131356',
    used: '€110 a tonne paid to harvesters for Ascophyllum (feamainn bhuí) in Connemara in February 2023, with French buyers competing with Arramara.'
  },
  {
    id: 11,
    title: 'Acadian Seaplants: Engineering seaweed processing technology',
    url: 'https://www.acadianseaplants.com/engineering-seaweed-processing-technology/',
    used: 'Acadian runs extraction at Cornwallis (Nova Scotia) and raw material plants at Arramara (Ireland) and Uist Asco (Scotland), and is adding automation and digital systems.'
  },
  {
    id: 12,
    title: 'Alfa Laval Foodec 200 decanter data sheet',
    url: 'https://pdf.directindustry.com/pdf/alfa-laval/foodec-200/16602-133030.html',
    used: 'Food grade decanter, 11 kW installed power, 1,400 kg. Capacity depends on the application.'
  },
  {
    id: 13,
    title: 'The Engineer: Uniform particle size reduction of wet or moist seaweeds (Hosokawa Micron)',
    url: 'https://www.theengineer.co.uk/content/product/uniform-particle-size-reduction-of-wet-or-moist-seaweeds',
    used: 'Prebreaker followed by a vertical disintegrator handles 12 to 20 t/h of wet seaweed with a narrow particle size.'
  },
  {
    id: 14,
    title: 'Vogelsang RedUnit grinder for seaweed and fish processing',
    url: 'https://news.vogelsang.info/en-ie/redunit-fish-and-seaweed-processing-grinder',
    used: 'Combined grinder and pump for seaweed as pre treatment before extraction, with interchangeable ripper rotors.'
  },
  {
    id: 15,
    title: 'Feedipedia: Rockweed (Ascophyllum nodosum), dried',
    url: 'https://feedipedia.review.fao.org/node/12573',
    used: 'Dried Ascophyllum meal is about 88% dry matter with ash 22.5% of dry matter.'
  },
  {
    id: 16,
    title: 'Regulation (EU) 2019/1009, the Fertilising Products Regulation',
    url: 'https://eur-lex.europa.eu/eli/reg/2019/1009/oj',
    used: 'A seaweed biostimulant can carry the CE mark as PFC 6(A) non microbial plant biostimulant, made from CMC 2 plants, plant parts or plant extracts.'
  },
  {
    id: 17,
    title: 'Commission Implementing Regulation (EU) 2021/1165, Annex II (organic production)',
    url: 'https://eur-lex.europa.eu/eli/reg_impl/2021/1165/oj',
    used: 'Seaweed products are allowed in organic farming when obtained by physical processes, extraction with water or aqueous acid or alkaline solution, or fermentation.'
  },
  {
    id: 18,
    title: 'seaweed.ie (M. D. Guiry): Liquid seaweed extracts',
    url: 'https://www.seaweed.ie/uses_general/extracts.php',
    used: 'Extracts are made by cold or hot water extraction of dried or wet seaweed. Irish makers include Brandon and BioAtlantis.'
  },
  {
    id: 19,
    title: 'Flottweg Z series decanters',
    url: 'https://www.flottweg.com/product-lines/decanter/z-series/',
    used: 'Alternative decanter range (Z3E, Z4E) for food and biomass slurries.'
  },
  {
    id: 20,
    title: 'Schütz food grade 1,000 L IBC product sheet (tanks.ie)',
    url: 'https://www.tanks.ie/files/pdf/1810_rs00584-ibc-new-un-1000l-schtz-plastic-pallet-food-grade.pdf',
    used: 'Filling temperature must not exceed 70 °C for HDPE packaging.'
  },
  {
    id: 21,
    title: 'seaweed.ie (M. D. Guiry): Seaweed meal and liquid seaweed extracts in Ireland',
    url: 'https://seaweed.ie/uses_ireland/irishseaweedmeal.html',
    used: '16,000 to 25,000 wet tonnes of Ascophyllum are cut by hand each year in Connemara and Donegal, drying to 3,000 to 5,000 dry tonnes of meal.'
  },
  {
    id: 22,
    title: 'Omex: Kelpak seaweed biostimulant product page',
    url: 'https://www.omex.co.uk/product/Kelpak/',
    used: 'Kelpak, one of the best known seaweed biostimulants, is made by a cell burst process without heat, chemical digestion or dehydration.'
  },
  {
    id: 23,
    title: 'USDA National Organic Program: Seaweed extract petition (BioAtlantis) and technical review',
    url: 'https://www.ams.usda.gov/sites/default/files/media/seaweed%20extract.pdf',
    used: 'BioAtlantis extracts fresh Irish Ascophyllum in mildly acidified tap water, then neutralises with KOH. Lists low temperature milling (Hervé and Roullier, 1977) as an established way to make liquid seaweed extract.'
  },
  {
    id: 24,
    title: 'Bob Vila: How to make seaweed fertilizer for the garden',
    url: 'https://www.bobvila.com/diy/seaweed-fertilizer-for-garden.md',
    used: 'The home method: rinsed seaweed covered with water in a lidded container and left to steep for 2 to 4 weeks, then strained.'
  }
];

// ---------------------------------------------------------------------------
// Inputs for the interactive model. Each has a range, a step and where the default came from.
// ---------------------------------------------------------------------------
export const INPUTS = {
  reactorM3: { label: 'Reactor size', unit: 'm³', min: 1, max: 20, step: 1, note: 'Gross volume of each extraction tank. Filled to 80%.', src: 'estimate' },
  reactors: { label: 'Number of reactors', unit: '', min: 1, max: 6, step: 1, note: 'Two reactors let one heat while the other empties. At level 1 these are the IBCs steeping side by side.', src: 'estimate' },
  hoursPerDay: { label: 'Plant running hours a day', unit: 'h', min: 8, max: 24, step: 1, note: 'Holding and decanting can run unattended into the evening.', src: 'estimate' },
  daysPerWeek: { label: 'Production days a week', unit: '', min: 1, max: 7, step: 1, note: 'Filling and dispatch run on the other days.', src: 'estimate' },
  weeksPerYear: { label: 'Production weeks a year', unit: '', min: 10, max: 50, step: 1, note: 'Ascophyllum is cut most of the year; turf sales run March to October.', src: 'estimate' },
  dryMatter: { label: 'Seaweed dry matter', unit: '%', min: 15, max: 35, step: 1, note: 'Fresh Ascophyllum is mostly water. Dried meal is 88% dry matter [15].', src: 'estimate' },
  waterRatio: { label: 'Water added per kg seaweed', unit: 'L', min: 0.5, max: 4, step: 0.1, note: 'OGT trial used 3 L [5]; the KOH patent used 2 to 1 [6]. Less water gives a stronger extract.', src: 'sourced' },
  kohPct: { label: 'KOH dose', unit: '% of fresh weight', min: 0, max: 6, step: 0.5, note: '3% to 6% of fresh weight in US 9,854,810 [6]. 0 gives a water only extract like the OGT trial [5].', src: 'sourced' },
  tempC: { label: 'Extraction temperature', unit: '°C', min: 5, max: 98, step: 1, note: 'Industry runs 70 to 100 °C with alkali [1]. Kept under 100 °C so the tank is not a pressure vessel. With no heat it is the shed temperature.', src: 'sourced' },
  holdH: { label: 'Hold or steep time', unit: 'h', min: 0.5, max: 504, step: 0.5, log: true, note: '2 to 2.5 h hot in the patent [6], 7 h in the OGT water trial [5], 2 to 4 weeks for a cold steep [24].', src: 'sourced' },
  targetSolids: { label: 'Finished product solids', unit: '%', min: 4, max: 25, step: 0.5, note: 'OGT sells 8% and 15% [4]. Higher than the made strength needs the evaporator.', src: 'sourced' },
  evaporator: { label: 'Evaporator fitted', unit: '', note: 'Falling film or MVR evaporator to concentrate, as OGT does [4]. Phase 2 item.', src: 'sourced' },
  heatRecovery: { label: 'Heat recovery', unit: '', note: 'Hot extract preheats the next batch of water through a plate exchanger and buffer tank.', src: 'estimate' },
  boilerKW: { label: 'Heat source size', unit: 'kW', min: 10, max: 2000, step: 10, note: 'Output of the steam or hot water generator.', src: 'estimate' },
  separation: { label: 'Separation', unit: '', note: 'Decanter (like OGT [4]) or a cheaper screw press with bag filters.', src: 'sourced' },
  heatSource: { label: 'Heat source', unit: '', note: 'Fuel for the steam generator, or no heat for a cold steep.', src: 'estimate' },
  mixIbc: { label: 'Share filled into 1,000 L IBC', unit: '%', min: 0, max: 100, step: 5, src: 'estimate' },
  mix20: { label: 'Share filled into 20 L drums', unit: '%', min: 0, max: 100, step: 5, src: 'estimate' },
  salesTarget: { label: 'Litres you expect to sell a year', unit: 'L', min: 5000, max: 120000000, step: 5000, log: true, note: 'One pitch plan is 100 L a season, 18 golf greens and tees 160 L.', src: 'estimate' },
  realisedPct: { label: 'Average price you get, as a share of list', unit: '%', min: 30, max: 100, step: 5, note: 'Distributor margin and season discounts bring this under 100%.', src: 'estimate' },
  ibcPrice: { label: 'IBC price per litre (ex VAT)', unit: '€', min: 2, max: 10, step: 0.25, note: 'IBC is price on request on the site.', src: 'estimate' },
  seaweedPrice: { label: 'Seaweed price per wet tonne', unit: '€', min: 50, max: 250, step: 5, note: '€110 a tonne in Connemara, February 2023 [10].', src: 'sourced' },
  staff: { label: 'Paid staff (full time equivalent)', unit: '', min: 0, max: 300, step: 0.5, log: true, src: 'estimate' },
  plants: { label: 'Plants', unit: '', min: 1, max: 5, step: 1, note: 'Copies of this plant in different regions (level 6).', src: 'estimate' }
};

export const SEPARATIONS = {
  decanter: { name: 'Decanter centrifuge', cakeDM: 0.3, loss: 0.01, rateM3h: 4, kW: 15, note: 'Alfa Laval Foodec class [12], cake about 30% solids (estimate).' },
  press: { name: 'Screw press and bag filters', cakeDM: 0.22, loss: 0.03, rateM3h: 2, kW: 5.5, note: 'Cheaper but wetter cake, slower on slimy alkaline slurry (estimate).' }
};

export const HEAT_SOURCES = {
  lpg: { name: 'LPG steam generator', eurPerKWh: 0.12, efficiency: 0.88, note: 'No mains gas in most of Connemara (estimate price).' },
  biomass: { name: 'Wood chip boiler', eurPerKWh: 0.055, efficiency: 0.8, note: 'Cheapest heat, needs a fuel store and SEAI SSRH support may apply (estimate).' },
  electric: { name: 'Electric steam boiler', eurPerKWh: 0.25, efficiency: 0.98, note: 'Simplest to fit, dearest to run (estimate price).' },
  none: { name: 'No heat (cold steep)', eurPerKWh: 0, efficiency: 1, note: 'The brew sits at shed temperature for days instead of hours. Simplest of all, but a weaker extract.' }
};

// True when the batch is a cold steep with no heating at all
export const isCold = (v) => v.heatSource === 'none';

// One model preset for each growth level (see GROWTH below). Picking a level sets the whole model.
// floorM2 and overheads feed the running costs; plants multiplies a level 5 plant for the group.
const BASE_RECIPE = { dryMatter: 25, waterRatio: 1, kohPct: 3, tempC: 85, holdH: 3, heatRecovery: true, heatSource: 'lpg', plants: 1 };
export const PRESETS = {
  l1: {
    level: 1,
    name: 'IBC brewing',
    values: { ...BASE_RECIPE, reactorM3: 1, reactors: 2, hoursPerDay: 8, daysPerWeek: 1, weeksPerYear: 40, boilerKW: 10, heatSource: 'none', heatRecovery: false, tempC: 12, holdH: 168, kohPct: 1.5, waterRatio: 1.2, evaporator: false, separation: 'press', staff: 0, targetSolids: 4, floorM2: 60, overheads: 3000, salesTarget: 30000 }
  },
  l2: {
    level: 2,
    name: 'Small batch unit',
    values: { ...BASE_RECIPE, reactorM3: 3, reactors: 1, hoursPerDay: 10, daysPerWeek: 2, weeksPerYear: 40, boilerKW: 60, heatRecovery: false, evaporator: false, separation: 'press', staff: 1.5, targetSolids: 8, floorM2: 200, overheads: 12000, salesTarget: 150000 }
  },
  l3: {
    level: 3,
    name: 'First automated factory',
    values: { ...BASE_RECIPE, reactorM3: 5, reactors: 1, hoursPerDay: 12, daysPerWeek: 2, weeksPerYear: 46, boilerKW: 200, evaporator: false, separation: 'decanter', staff: 2.5, targetSolids: 8, floorM2: 720, overheads: 29000, salesTarget: 500000 }
  },
  l4: {
    level: 4,
    name: 'Growth factory',
    values: { ...BASE_RECIPE, reactorM3: 10, reactors: 2, hoursPerDay: 12, daysPerWeek: 5, weeksPerYear: 48, boilerKW: 450, evaporator: true, separation: 'decanter', staff: 8, targetSolids: 15, floorM2: 1500, overheads: 80000, salesTarget: 3000000 }
  },
  l5: {
    level: 5,
    name: 'Industrial plant',
    values: { ...BASE_RECIPE, reactorM3: 20, reactors: 3, hoursPerDay: 20, daysPerWeek: 5, weeksPerYear: 48, boilerKW: 1500, evaporator: true, separation: 'decanter', staff: 32, targetSolids: 15, floorM2: 3500, overheads: 400000, salesTarget: 15000000 }
  },
  l6: {
    level: 6,
    name: 'International group',
    values: { ...BASE_RECIPE, reactorM3: 20, reactors: 3, hoursPerDay: 20, daysPerWeek: 5, weeksPerYear: 50, boilerKW: 1500, evaporator: true, separation: 'decanter', staff: 250, targetSolids: 15, floorM2: 17500, overheads: 3000000, plants: 5, salesTarget: 75000000 }
  }
};

export const DEFAULTS = {
  ...PRESETS.l3.values,
  level: 3,
  mixIbc: 40,
  mix20: 40,
  salesTarget: 60000,
  realisedPct: 70,
  ibcPrice: 5,
  seaweedPrice: 110
};

// Prices in products.js are euro inc VAT; turn into ex VAT per litre
const VAT = 1.23;
export const LIST_EX_VAT = { l5: 69 / VAT / 5, l20: 249 / VAT / 20 };

// Running cost assumptions, all estimates
export const COSTS = {
  kohEurPerKg: 1.4, // potassium hydroxide flake, bulk
  electricityEurPerKWh: 0.25,
  waterEurPerM3: 3.2, // Uisce Éireann non domestic water plus wastewater, rough
  pack5: 1.3, // 5 L drum, cap and label
  pack20: 3.8,
  packIbc: 110, // reconditioned food grade IBC with pallet
  staffEurPerFte: 45000, // loaded wage
  rentEurPerM2: 45, // Údarás or private industrial unit, per year
  labTesting: 12000, // outside lab tests per year
  insurance: 9000,
  maintenancePctCapex: 0.03,
  residueEurPerT: -10, // cost to have wet cake taken for compost or land; positive if sold
  sundries: 8000
};

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

// Share of seaweed dry matter that ends up dissolved. A simple model fitted to the OGT water only
// scale up (about 46% at 65 °C for 7 h, [5]) and the typical alkaline conditions in [1] and [6].
// Water soluble part (salts, mannitol, laminarin, some fucoidan and phenolics) plus an alkali part (alginate).
// Below 40 °C the same model runs slower (rate halves every 10 °C colder) and the alkali takes out
// far less alginate, so a cold steep needs days, not hours, and gives a weaker extract (estimate).
export function extractionYield({ tempC, holdH, kohPct }) {
  const slow = tempC >= 40 ? 1 : Math.pow(2, (tempC - 40) / 10);
  const waterTop = tempC >= 20 ? 0.35 + 0.15 * clamp((tempC - 20) / 60) : 0.28 + 0.07 * clamp((tempC - 5) / 15);
  const water = waterTop * (1 - Math.exp(-(holdH * slow) / 1));
  const alkaliTemp = Math.max(clamp((tempC - 40) / 50), 0.25 * clamp((tempC - 5) / 35));
  const alkali = 0.3 * (1 - Math.exp(-kohPct / 2)) * alkaliTemp * (1 - Math.exp(-(holdH * slow) / 1.5));
  return clamp(water + alkali, 0, 0.85);
}

// Product density rises with dissolved solids (estimate, about 1.07 at 15%)
export const specificGravity = (solidsPct) => 1 + 0.0045 * solidsPct;

// Machines that use power: kW and hours they run per batch (fn of the batch) or per day
export function electricLoads(b, v) {
  const sep = SEPARATIONS[v.separation];
  if (v.level === 1) {
    return [
      { name: 'Garden shredder', kW: 2.5, h: 0.5 },
      { name: isCold(v) ? 'Drill paddle for the daily stir' : 'IBC paddle mixer', kW: 0.75, h: isCold(v) ? 0.25 + v.holdH / 24 / 6 : 1 + v.holdH / 2 },
      { name: 'Drain pump', kW: 0.55, h: 0.5 },
      { name: 'Lights and sockets', kW: 0.5, h: 6 }
    ];
  }
  if (v.level === 2) {
    return [
      { name: 'Wet grinder', kW: 5.5, h: b.fillH },
      { name: 'Vat agitator', kW: 2.2, h: b.fillH + b.heatH + v.holdH },
      { name: 'Slurry pump', kW: 2.2, h: b.decantH },
      { name: sep.name, kW: sep.kW, h: b.decantH + 0.3 },
      { name: 'Transfer pump', kW: 1.5, h: 1 },
      { name: 'Compressor', kW: 2.2, h: 1 },
      { name: 'Drum filler', kW: 1, h: 1 },
      { name: 'Lights, controls and office', kW: 1.5, h: 8 }
    ];
  }
  const big = v.reactorM3 >= 20 ? 2.5 : 1;
  return [
    { name: 'Intake hopper tipper hydraulics', kW: 7.5 * big, h: 0.3 },
    { name: 'Wash spray pump', kW: 5.5 * big, h: b.fillH },
    { name: 'Drum washer drive', kW: 3 * big, h: b.fillH },
    { name: 'Dewatering screen', kW: 1.5 * big, h: b.fillH },
    { name: 'Conveyors', kW: 4.5 * big, h: b.fillH },
    { name: 'Wet cutter', kW: 22 * big, h: b.fillH },
    { name: 'Reactor agitator', kW: v.reactorM3 >= 20 ? 30 : v.reactorM3 >= 10 ? 15 : 7.5, h: b.fillH + b.heatH + v.holdH + b.decantH },
    { name: 'Slurry pump', kW: 5.5 * big, h: b.decantH },
    { name: sep.name, kW: sep.kW * (v.reactorM3 >= 20 ? 3 : v.reactorM3 >= 10 ? 1.5 : 1), h: b.decantH + 0.3 },
    { name: 'Transfer and dosing pumps', kW: 3 * big, h: b.decantH + 0.5 },
    { name: 'Dry cooler fans', kW: 4 * big, h: b.decantH },
    { name: 'Compressor', kW: 5.5 * big, h: 2 },
    { name: 'Filling lines', kW: 4 * big, h: 1.5 },
    { name: 'Lighting, controls and office (per batch share)', kW: 3 * big, h: 4 }
  ];
}

// Bigger reactors get a bigger separator (estimate: capacity rises with reactor size to the power 0.8)
export const sepRateFor = (v) => SEPARATIONS[v.separation].rateM3h * Math.pow(Math.max(1, v.reactorM3 / 5), 0.8);

// The whole plant model: one batch, then a day and a year
export function computePlant(v) {
  const sep = SEPARATIONS[v.separation];
  const heat = HEAT_SOURCES[v.heatSource];
  const dm = v.dryMatter / 100;
  const r = v.waterRatio;
  const k = v.kohPct / 100;
  const working = v.reactorM3 * 0.8; // m³
  const slurryDensity = 1050; // kg/m³ (estimate)

  // One batch
  const seaweed = (working * slurryDensity) / (1 + r + k); // kg fresh
  const koh = seaweed * k;
  const water = seaweed * r;
  const carry = seaweed * 0.05; // wash water still on the seaweed after dewatering (estimate)
  const dryM = seaweed * dm;
  const yieldFrac = extractionYield(v);
  const dissolvedWeed = dryM * yieldFrac;
  const insoluble = dryM - dissolvedWeed;
  const dissolved = dissolvedWeed + koh;
  const liquidWater = seaweed * (1 - dm) + water + carry;
  const liquor = liquidWater + dissolved;
  const madeSolids = dissolved / liquor;
  const cake = insoluble / sep.cakeDM;
  const cakeLiquid = cake - insoluble;
  const centrate = Math.max(0, liquor - cakeLiquid) * (1 - sep.loss);
  const solidsRecovered = centrate * madeSolids;
  const target = v.targetSolids / 100;
  let product, evaporated = 0, dilution = 0, finalSolids;
  if (target >= madeSolids) {
    if (v.evaporator) {
      product = solidsRecovered / target;
      evaporated = centrate - product;
      finalSolids = target;
    } else {
      product = centrate;
      finalSolids = madeSolids;
    }
  } else {
    product = solidsRecovered / target;
    dilution = product - centrate;
    finalSolids = target;
  }
  const sg = specificGravity(finalSolids * 100);
  const litres = product / sg;

  // Heat for one batch
  const cold = isCold(v);
  const tIn = 10;
  const tDecant = cold ? v.tempC : v.tempC - 8;
  let waterIn = cold ? v.tempC : tIn;
  if (v.heatRecovery && !cold) {
    const recoverable = 0.6 * centrate * 3.9 * Math.max(0, tDecant - tIn); // kJ
    waterIn = Math.min(tDecant - 5, tIn + recoverable / Math.max(1, water * 4.18));
  }
  const heatSeaweedKWh = (seaweed * 3.6 * (v.tempC - tIn)) / 3600;
  const heatWaterKWh = (water * 4.18 * Math.max(0, v.tempC - waterIn)) / 3600;
  const holdLossKWh = (v.reactorM3 >= 10 ? 4 : 2.5) * v.holdH;
  const heatKWh = cold ? 0 : (heatSeaweedKWh + heatWaterKWh) * 1.1 + holdLossKWh;
  const evapKWhE = (evaporated / 1000) * 25; // MVR, about 25 kWh electric per tonne of water (estimate)

  // Times for one batch, in hours
  const washRateTph = Math.max(2, (seaweed / 1000) / 0.75); // wash line sized to load a batch in 45 min
  const fillH = seaweed / 1000 / washRateTph + 0.15;
  const heatH = cold ? 0 : heatKWh / (v.boilerKW * heat.efficiency);
  const sepRate = sepRateFor(v);
  const decantH = (liquor + insoluble) / 1000 / 1.05 / sepRate;
  const cipH = 0.4;
  const cycleH = fillH + heatH + v.holdH + decantH + cipH;

  // Batches a day: reactors run staggered, the separator is shared.
  // A steep longer than a day runs on its own over the week, so count batches over the calendar
  // and spread them across the working days (each tank is emptied and refilled on a working day).
  const daysPerYear = v.daysPerWeek * v.weeksPerYear;
  const plants = v.plants || 1;
  let batchesPerDay;
  if (cycleH > 24) {
    const spacing = 7 / v.daysPerWeek; // days between working days
    const daysPerBatch = Math.max(spacing, Math.ceil(v.holdH / 24 / spacing - 1e-9) * spacing);
    const perTankYear = Math.floor((v.weeksPerYear * 7) / daysPerBatch);
    batchesPerDay = (v.reactors * perTankYear) / Math.max(1, daysPerYear);
  } else {
    const perReactor = Math.max(1, Math.floor((v.hoursPerDay + v.holdH + heatH) / cycleH));
    const separatorLimit = Math.max(1, Math.floor(v.hoursPerDay / (decantH + 0.3)));
    batchesPerDay = Math.min(v.reactors * perReactor, separatorLimit);
  }
  const batchesPerYear = batchesPerDay * daysPerYear * plants;

  const loads = electricLoads({ fillH, heatH, decantH }, v);
  const elecKWhBatch = loads.reduce((s, l) => s + l.kW * l.h, 0) + evapKWhE + (v.heatSource === 'electric' ? heatKWh / heat.efficiency : 0);
  const connectedKW = loads.reduce((s, l) => s + l.kW, 0) + (v.evaporator ? 45 : 0) + (v.heatSource === 'electric' ? v.boilerKW : 0);

  const washWaterM3 = (seaweed / 1000) * 1.5; // counter current wash, about 1.5 m³ a tonne (estimate)
  const cipWaterM3 = 1.5 + v.reactorM3 * 0.1;
  const processWaterM3 = (water + dilution) / 1000;
  const effluentM3 = washWaterM3 + cipWaterM3;

  const year = {
    seaweedT: (seaweed * batchesPerYear) / 1000,
    litres: litres * batchesPerYear,
    kohKg: koh * batchesPerYear,
    cakeT: (cake * batchesPerYear) / 1000,
    waterM3: (washWaterM3 + cipWaterM3 + processWaterM3) * batchesPerYear,
    effluentM3: effluentM3 * batchesPerYear,
    heatKWh: heatKWh * batchesPerYear,
    elecKWh: elecKWhBatch * batchesPerYear,
    evaporatedT: (evaporated * batchesPerYear) / 1000
  };
  const daysNeeded = v.salesTarget / Math.max(1, litres * batchesPerDay * plants);

  return {
    batch: {
      seaweed, koh, water, carry, dryM, yieldFrac, dissolved, insoluble, liquor, madeSolids, cake, cakeLiquid,
      centrate, product, evaporated, dilution, finalSolids, sg, litres, waterIn, heatKWh, evapKWhE,
      fillH, heatH, decantH, cipH, cycleH, washRateTph, elecKWhBatch, washWaterM3, cipWaterM3, processWaterM3, effluentM3,
      litresPerTonne: litres / (seaweed / 1000),
      seaweedToKoh: koh > 0 ? (seaweed * dm) / koh : Infinity,
      freshToKoh: koh > 0 ? seaweed / koh : Infinity,
      hopperM3: seaweed / 600 // wet seaweed about 0.6 t per m³ loose (estimate)
    },
    batchesPerDay, daysPerYear, batchesPerYear, plants, loads, connectedKW, sepRate,
    perDay: { seaweed: seaweed * batchesPerDay, litres: litres * batchesPerDay },
    year, daysNeeded
  };
}

// ---------------------------------------------------------------------------
// Capital cost lines in euro, low and high, at the first factory scale (one 5 m³ reactor).
// scale: true lines grow with reactor volume to the power 0.6, the usual rule for process plant.
// ---------------------------------------------------------------------------
export const CAPEX = [
  { group: 'Intake and washing', name: 'Weighed stainless tipping intake hopper with drain floor, spray bars and hydraulic lift', low: 45000, high: 90000, scale: true },
  { group: 'Intake and washing', name: 'Drum washer with stone trap and dewatering screen', low: 40000, high: 85000, scale: true },
  { group: 'Intake and washing', name: 'Stainless incline belt and shaftless screw conveyors', low: 30000, high: 60000, scale: true },
  { group: 'Size reduction', name: 'Wet cutter or prebreaker with weighed buffer hopper', low: 40000, high: 95000, scale: true },
  { group: 'Extraction', name: 'Jacketed 316L reactor with agitator, insulated, on load cells (each)', low: 55000, high: 110000, scale: true, perReactor: true },
  { group: 'Extraction', name: 'KOH dosing skid in a bund with mass flow meter', low: 10000, high: 20000 },
  { group: 'Extraction', name: 'Progressive cavity slurry pumps and transfer pumps', low: 20000, high: 45000, scale: true },
  { group: 'Separation', name: 'Separation machine (decanter new, or screw press)', low: 140000, high: 240000, scale: true, separation: true },
  { group: 'Separation', name: 'Vibrating screen and duplex bag filters to 50 µm', low: 10000, high: 25000 },
  { group: 'Heat', name: 'Steam or hot water generator with water treatment', low: 50000, high: 110000, scale: true },
  { group: 'Heat', name: 'Plate heat exchangers and hot water buffer tank (heat recovery)', low: 25000, high: 50000, scale: true },
  { group: 'Heat', name: 'Dry cooler for final cooling', low: 15000, high: 35000, scale: true },
  { group: 'Tanks', name: 'Stabilisation tank and three product storage tanks, 316L', low: 70000, high: 140000, scale: true },
  { group: 'Filling', name: 'IBC and 20 L filler on a platform scale', low: 25000, high: 60000 },
  { group: 'Filling', name: '5 L and 20 L gravimetric filler with capper and labeller', low: 40000, high: 90000 },
  { group: 'Services', name: 'Air compressor, dryer and air receiver', low: 10000, high: 18000 },
  { group: 'Services', name: 'CIP set (caustic and rinse tanks, pump, spray balls)', low: 25000, high: 50000 },
  { group: 'Services', name: 'Sand trap, settlement tank and effluent sampling chamber', low: 20000, high: 50000 },
  { group: 'Services', name: 'Residue screw to a covered trailer bay', low: 10000, high: 20000 },
  { group: 'Controls and power', name: 'PLC, SCADA, instruments and integration', low: 90000, high: 170000 },
  { group: 'Controls and power', name: 'Motor control centre, drives, cabling and earthing', low: 60000, high: 120000, scale: true },
  { group: 'Install', name: 'Stainless pipework, valves and installation', low: 70000, high: 140000, scale: true },
  { group: 'Building', name: 'Fit out of a leased shed: floors to falls, drains, bunds, mezzanine, lab', low: 120000, high: 250000 },
  { group: 'Building', name: 'Laboratory equipment (pH, refractometer, oven, balance, viscometer)', low: 10000, high: 25000 },
  { group: 'Phase 2', name: 'Evaporator (MVR or two effect falling film)', low: 350000, high: 800000, scale: true, evaporator: true }
];

export const SEPARATION_CAPEX = { decanter: [140000, 240000], decanterUsed: [50000, 100000], press: [40000, 90000] };

export function capexTotals(v, usedDecanter) {
  // Levels 1, 2, 5 and 6 use the level's own range; the line by line list is for levels 3 and 4
  const lvl = GROWTH.find((g) => g.level === v.level);
  if (lvl && ![3, 4].includes(lvl.level)) {
    const lines = [{ group: `Level ${lvl.level}`, name: `${lvl.name}: kit, fit out and install (see Growth levels)`, low: lvl.capex[0], high: lvl.capex[1] }];
    return { lines, sub: lvl.capex, engineering: [0, 0], contingency: [0, 0], total: lvl.capex, byLevel: true };
  }
  const factor = Math.pow(v.reactorM3 / 5, 0.6);
  const lines = CAPEX.filter((l) => !l.evaporator || v.evaporator).map((l) => {
    let [low, high] = [l.low, l.high];
    if (l.separation) {
      [low, high] = v.separation === 'press' ? SEPARATION_CAPEX.press : usedDecanter ? SEPARATION_CAPEX.decanterUsed : SEPARATION_CAPEX.decanter;
    }
    const f = l.scale ? factor : 1;
    const n = l.perReactor ? v.reactors : 1;
    return { ...l, low: low * f * n, high: high * f * n };
  });
  const sub = lines.reduce((a, l) => [a[0] + l.low, a[1] + l.high], [0, 0]);
  const engineering = [sub[0] * 0.1, sub[1] * 0.15];
  const contingency = [(sub[0] + engineering[0]) * 0.15, (sub[1] + engineering[1]) * 0.15];
  return {
    lines,
    sub,
    engineering,
    contingency,
    total: [sub[0] + engineering[0] + contingency[0], sub[1] + engineering[1] + contingency[1]]
  };
}

// Yearly money from the model
export function money(v, m, capex) {
  const floorM2 = v.floorM2 ?? 720;
  const sold = Math.min(v.salesTarget, m.year.litres);
  const ibcShare = v.mixIbc / 100;
  const share20 = Math.min(v.mix20 / 100, 1 - ibcShare);
  const share5 = Math.max(0, 1 - ibcShare - share20);
  const listPerLitre = ibcShare * v.ibcPrice + share20 * LIST_EX_VAT.l20 + share5 * LIST_EX_VAT.l5;
  const revenue = sold * listPerLitre * (v.realisedPct / 100);
  // Make what you sell, not the full capacity
  const madeShare = m.year.litres > 0 ? sold / m.year.litres : 0;
  const y = m.year;
  const heat = HEAT_SOURCES[v.heatSource];
  const units = { ibc: (sold * ibcShare) / 1000, d20: (sold * share20) / 20, d5: (sold * share5) / 5 };
  const lines = [
    { name: 'Seaweed', value: y.seaweedT * madeShare * v.seaweedPrice },
    { name: 'Potassium hydroxide', value: y.kohKg * madeShare * COSTS.kohEurPerKg },
    { name: 'Heat fuel', value: v.heatSource === 'electric' ? 0 : ((y.heatKWh * madeShare) / heat.efficiency) * heat.eurPerKWh },
    { name: 'Electricity', value: y.elecKWh * madeShare * COSTS.electricityEurPerKWh },
    { name: 'Water and wastewater', value: y.waterM3 * madeShare * COSTS.waterEurPerM3 },
    { name: 'Packaging', value: units.ibc * COSTS.packIbc + units.d20 * COSTS.pack20 + units.d5 * COSTS.pack5 },
    { name: 'Residue taken away', value: -COSTS.residueEurPerT * y.cakeT * madeShare },
    { name: 'Staff', value: v.staff * COSTS.staffEurPerFte },
    { name: 'Rent', value: floorM2 * COSTS.rentEurPerM2 },
    { name: 'Maintenance', value: ((capex.total[0] + capex.total[1]) / 2) * COSTS.maintenancePctCapex },
    { name: 'Lab tests, insurance and sundries', value: v.overheads ?? COSTS.labTesting + COSTS.insurance + COSTS.sundries }
  ];
  const opex = lines.reduce((s, l) => s + l.value, 0);
  const margin = revenue - opex;
  const midCapex = (capex.total[0] + capex.total[1]) / 2;
  return {
    sold, revenue, listPerLitre, lines, opex, margin, units,
    costPerLitre: sold > 0 ? opex / sold : 0,
    paybackYears: margin > 0 ? midCapex / margin : null
  };
}

// ---------------------------------------------------------------------------
// Process stages, in flow order. Machines, settings and sensors for each.
// ---------------------------------------------------------------------------
export const STAGES = [
  {
    id: 'intake',
    no: 1,
    name: 'Weighed intake and wash hopper',
    short: 'Intake',
    what: 'The harvester tips the load straight into a stainless hopper that sits on four load cells, so every load is weighed and logged against the harvester and the bay it came from. A perforated false floor lets sea water drain to a sump. Spray bars then rinse the load three times while it sits. When the PLC sees the weight settle and the rinse water conductivity drop, the hopper lifts on a hydraulic column and tips into the washer feed.',
    machine: 'Custom 316 stainless tipping hopper on 4 compression load cells with a Siemens SIWAREX weighing module, hydraulic column lift, perforated floor, 3 spray bars and a sump with a stone trap.',
    makes: 'Built by an Irish stainless fabricator to our drawing. Load cells: Mettler Toledo or HBM. Weighing: Siemens SIWAREX WP231.',
    size: (b) => `Holds one batch: about ${fmt(b.seaweed / 1000, 1)} t, needs ${fmt(Math.ceil(b.hopperM3 + 1))} m³`,
    settings: ['Drain 10 minutes', 'Three rinse cycles of 2 minutes', 'Tip when weight is steady and rinse conductivity is low'],
    human: 'Driver tips the load and scans the docket. No other hands on.',
    sources: [4, 5]
  },
  {
    id: 'wash',
    no: 2,
    name: 'Drum washer and dewatering',
    short: 'Wash',
    what: 'A rotating perforated drum tumbles the seaweed under fresh water sprays to knock off sand, shells, stones and salt. The last rinse water is pumped back to the first rinse (counter current) so the plant uses about half the water. A vibrating dewatering screen then drains the seaweed before it goes on. OGT triple washes its Ascophyllum in the same way.',
    machine: 'Stainless rotary drum washer with internal flights, stone trap and recirculating spray pump, then a vibrating dewatering screen.',
    makes: 'Food and vegetable washer makers such as Kronen, Tummers or Turatti, or a seaweed line from Kerone.',
    size: (b) => `${fmt(b.washRateTph, 1)} t/h so a batch loads in about 45 minutes`,
    settings: ['Drum 6 to 10 rpm', 'Fresh water rinse on the last third only', 'Recirculate the first two thirds'],
    human: 'None. Stone trap emptied once a day.',
    sources: [4, 5]
  },
  {
    id: 'cut',
    no: 3,
    name: 'Wet cutting',
    short: 'Cutting',
    what: 'A wet cutter chops the seaweed to small pieces so the alkali can reach inside the fronds. The OGT scale up used pieces of about 1 mm and the KOH patent milled to 5 to 10 mm. The cut seaweed falls into a buffer hopper on load cells, which weighs out exactly one batch into the reactor.',
    machine: 'Wet cutter with a shaftless screw feed, discharging to a weighed stainless buffer hopper.',
    makes: 'Vogelsang RedUnit or RotaCut, Hosokawa Prebreaker, or an Urschel Comitrol for finer cuts.',
    size: (b) => `${fmt(b.washRateTph, 1)} t/h, cut to 3 to 10 mm`,
    settings: ['Target 3 to 10 mm pieces', 'Stop on high motor current or empty feed'],
    human: 'None.',
    sources: [5, 6, 13, 14]
  },
  {
    id: 'react',
    no: 4,
    name: 'Alkaline extraction reactor',
    short: 'Reactor',
    what: 'The heart of the plant. Preheated water and potassium hydroxide are metered into a jacketed stainless reactor, the cut seaweed drops in from the buffer hopper and the agitator runs. Steam in the jacket lifts the slurry to temperature and holds it. Alkaline hydrolysis at 70 to 100 °C is the most common industrial method and is used for Maxicrop, Seasol and Acadian. We stay under 100 °C at normal pressure so the reactor is a simple open vented tank, not a pressure vessel.',
    machine: 'Jacketed 316L stainless tank with a dished bottom, low speed anchor or pitched blade agitator on a variable speed drive, insulated and clad, on load cells, with a vent condenser and a CIP spray ball.',
    makes: 'Irish or UK dairy tank fabricators (the same people who make milk silos and processing vats). Agitator: Ekato or Lightnin.',
    size: (b, v) => `${v.reactors} × ${v.reactorM3} m³ (${fmt(v.reactorM3 * 0.8, 1)} m³ working), ${fmt(b.seaweed / 1000, 2)} t seaweed a batch`,
    settings: [],
    human: 'None. The recipe runs from the PLC.',
    sources: [1, 2, 3, 5, 6]
  },
  {
    id: 'separate',
    no: 5,
    name: 'Separation',
    short: 'Separate',
    what: 'The hot slurry is pumped to a decanter centrifuge that spins the leftover seaweed out as a damp cake and lets the clear brown liquid run on. OGT uses a decanter for the same job. The liquid then passes a vibrating screen and duplex bag filters down to 50 µm, as in the KOH patent, so nothing blocks a sprayer nozzle.',
    machine: 'Food grade decanter centrifuge on a plinth, fed by a progressive cavity pump with a flow meter, then a vibrating screen and duplex 50 µm bag filters.',
    makes: 'Alfa Laval Foodec 100 or 200, Flottweg Z3E, or GEA. Pumps: Seepex or Netzsch. Used decanters are common and halve the price.',
    size: (b, v) => `${SEPARATIONS[v.separation].name}, about ${fmt(sepRateFor(v), 1)} m³/h, ${fmt(b.decantH, 1)} h a batch`,
    settings: ['Feed at 70 to 80 °C so it stays thin', 'Bowl speed and differential set by the supplier on trial', 'Change bag filter on high differential pressure'],
    human: 'None while running. Weekly check of the bowl.',
    sources: [4, 6, 12, 19]
  },
  {
    id: 'cool',
    no: 6,
    name: 'Heat recovery and cooling',
    short: 'Cool',
    what: 'The hot extract goes through a plate heat exchanger where it warms the fresh water for the next batch, which is stored in an insulated buffer tank. That cuts the heat needed for each batch by about half. A second plate exchanger on a dry cooler brings the extract down to under 30 °C before it reaches the tanks.',
    machine: 'Two gasketed plate heat exchangers, a 316 insulated hot water buffer tank and a glycol dry cooler.',
    makes: 'Alfa Laval, SWEP or Kelvion plates. Dry cooler: Güntner or Thermokey.',
    size: (b) => `Preheats process water to about ${fmt(b.waterIn)} °C`,
    settings: ['Extract out under 30 °C', 'Buffer tank kept at 65 to 75 °C'],
    human: 'None.',
    sources: []
  },
  {
    id: 'stabilise',
    no: 7,
    name: 'Stabilise, standardise and test',
    short: 'Stabilise',
    what: 'In a stirred stabilisation tank the PLC checks pH and solids with inline sensors and trims them: a little more KOH or acid to hold pH in the 8 to 10 range typical of alkaline extracts, and water to bring solids to the label strength. A sample goes to the lab and the batch stays on hold in the tank until it is released on the SCADA screen.',
    machine: 'Stirred 316L stabilisation tank with inline pH, conductivity and a refractometer or density meter, plus dosing pumps.',
    makes: 'Endress+Hauser Memosens pH, Anton Paar density, Vaisala or Schmidt+Haensch inline refractometer.',
    size: (b) => `One batch: about ${fmt(b.litres)} L at ${fmt(b.finalSolids * 100, 1)}% solids`,
    settings: ['pH 8 to 10', 'Solids to label strength', 'Hold until lab release'],
    human: 'One person takes a sample and presses release. The only real human step.',
    sources: [3, 4]
  },
  {
    id: 'store',
    no: 8,
    name: 'Product storage',
    short: 'Storage',
    what: 'Released batches move to insulated stainless storage tanks with radar level and a slow mixer, so the product stays even. Tanks sit in a bund that holds 110% of the biggest tank.',
    machine: 'Three vertical 316L tanks with radar level, low speed mixer, vent filter and CIP spray ball, in a concrete bund.',
    makes: 'Irish dairy tank fabricators. Level: VEGA or Endress+Hauser Micropilot radar.',
    size: (b) => `Each tank holds about ${fmt(Math.max(5, Math.ceil((b.litres * 2) / 5000) * 5))} m³ (two batches)`,
    settings: ['Mix 10 minutes every hour', 'Keep over 5 °C in winter'],
    human: 'None.',
    sources: []
  },
  {
    id: 'fill',
    no: 9,
    name: 'Filling 5 L, 20 L and IBC',
    short: 'Filling',
    what: 'IBCs are filled by weight on a platform scale with a bottom up lance. Drums run on a small gravimetric line: the operator places empty drums on the conveyor, the filler fills by weight, a capper puts the cap on and a labeller adds the batch label with the lot number printed from the SCADA batch record.',
    machine: 'IBC and drum filler on a scale, plus a two head gravimetric filler with capper, labeller and roller conveyor.',
    makes: 'Feige Filling (Germany) for IBC and drums, or Irish and UK packaging line builders.',
    size: () => 'About 120 drums an hour, an IBC in under 10 minutes',
    settings: ['Fill by weight', 'Lot number and best before printed on the label'],
    human: 'One person loads empties and stacks pallets. A palletising robot can come later.',
    sources: []
  },
  {
    id: 'residue',
    no: 10,
    name: 'Residue',
    short: 'Residue',
    what: 'The decanter cake falls onto a screw that carries it out of the building into a covered trailer bay. See the Residue tab for where it goes.',
    machine: 'Stainless screw conveyor to a covered bay or a tipping trailer.',
    makes: 'Any screw conveyor maker.',
    size: (b) => `About ${fmt(b.cake)} kg of cake a batch`,
    settings: [],
    human: 'Trailer swapped when full.',
    sources: [4, 7]
  }
];

// ---------------------------------------------------------------------------
// Control system
// ---------------------------------------------------------------------------
export const CONTROL_CHOICE = {
  pick: 'Siemens S7-1500F PLC with ET 200SP remote IO on PROFINET, WinCC Unified touch panels at the machines and Ignition by Inductive Automation as the plant SCADA.',
  why: [
    'Siemens is the most common PLC in Irish food and dairy plants, so local integrators, spares and service are easy to find.',
    'The F (fail safe) CPU runs emergency stops, guard doors and the tipping hopper light curtain in the same controller, so no separate safety relay panel.',
    'SIWAREX weighing modules plug straight into the same IO for the hopper, buffer and reactor load cells.',
    'Ignition is licensed per server, not per screen or tag, so the SCADA, historian, batch reports and phone alerts cost one fee and you can view it on a phone or laptop anywhere.',
    'The decanter, filler and boiler come with their own PLCs; they all talk PROFINET or OPC UA to the main PLC.'
  ],
  alternative: 'Allen Bradley CompactLogix 5380 with Ignition is a good second choice if your integrator prefers Rockwell. Siemens WinCC Unified on its own also works but costs more as tags grow.',
  architecture: [
    { tier: 'Office and phone', items: ['Ignition SCADA server (small industrial PC)', 'Historian and batch records (SQL)', 'Phone and email alarms', 'Remote access through a VPN router (Siemens SINEMA RC or Ewon)'] },
    { tier: 'Control', items: ['S7-1500F CPU 1515F in the main panel', 'TIA Portal recipes in the ISA 88 style: phases for fill, dose, heat, hold, transfer, CIP', 'UPS for PLC and network'] },
    { tier: 'Field', items: ['ET 200SP remote IO in the wet area (IP65 stainless box)', 'SINAMICS G120 drives on PROFINET', 'SIWAREX WP231 weighing modules', 'Decanter, filler and boiler PLCs as PROFINET devices'] }
  ],
  philosophy: [
    'Every batch is a recipe: seaweed weight, water ratio, KOH dose, temperature, hold time and target solids. The PLC runs it step by step and logs every reading against the batch number.',
    'A load cannot tip until the hopper weight is steady and the washer is running. The washer cannot run unless the cutter and buffer hopper have room. Each machine only starts when the next one is ready.',
    'If the reactor temperature, pH or agitator current goes out of range the step pauses and a phone alarm goes out.',
    'Holding and decanting can run unattended into the evening; the plant shuts itself down to a safe state and CIP rinses the lines.',
    'Human steps are just: tip the load and scan the docket, take a lab sample and press release, place empty containers and move pallets.'
  ]
};

// IO list: tag, description, type, instrument and stage
export const IO_LIST = [
  ['WT101', 'Intake hopper weight (4 load cells)', 'AI', 'Mettler Toledo load cells, SIWAREX WP231', 'intake'],
  ['LSH101', 'Intake sump high level', 'DI', 'Endress+Hauser Liquiphant FTL31', 'intake'],
  ['CT102', 'Rinse water conductivity', 'AI', 'Endress+Hauser Indumax CLS50D', 'intake'],
  ['XV103', 'Spray bar valve', 'DO', 'Pneumatic ball valve', 'intake'],
  ['P104', 'Sump pump run', 'DO', 'Grundfos submersible', 'intake'],
  ['ZS105', 'Hopper down and up positions', 'DI', 'Inductive proximity switches (2)', 'intake'],
  ['HY106', 'Tipper raise and lower', 'DO', 'Hydraulic valves (2)', 'intake'],
  ['GS107', 'Light curtain and guard', 'DI', 'Safety rated, F IO', 'intake'],
  ['M201', 'Drum washer drive', 'DO', 'SINAMICS G120 on PROFINET', 'wash'],
  ['FT202', 'Fresh rinse water flow', 'AI', 'Endress+Hauser Promag W', 'wash'],
  ['P203', 'Recirculation pump', 'DO', 'Grundfos', 'wash'],
  ['M204', 'Dewatering screen', 'DO', 'Motor starter', 'wash'],
  ['M205', 'Incline conveyor', 'DO', 'SINAMICS G120', 'wash'],
  ['SS206', 'Conveyor zero speed', 'DI', 'Speed sensor', 'wash'],
  ['M301', 'Wet cutter drive', 'DO', 'SINAMICS G120', 'cut'],
  ['IT302', 'Cutter motor current', 'AI', 'From drive', 'cut'],
  ['WT303', 'Buffer hopper weight', 'AI', 'Load cells, SIWAREX', 'cut'],
  ['XV304', 'Buffer hopper slide gate', 'DO', 'Pneumatic', 'cut'],
  ['WT401', 'Reactor weight', 'AI', 'Load cells, SIWAREX', 'react'],
  ['TT402', 'Reactor temperature (2 for redundancy)', 'AI', 'Endress+Hauser iTHERM TM411', 'react'],
  ['TT403', 'Jacket return temperature', 'AI', 'iTHERM', 'react'],
  ['TCV404', 'Steam control valve', 'AO', 'Spirax Sarco control valve', 'react'],
  ['AT405', 'Reactor pH (high pH, high temperature probe)', 'AI', 'Endress+Hauser Memosens', 'react'],
  ['M406', 'Agitator speed', 'AO', 'SINAMICS G120', 'react'],
  ['IT407', 'Agitator current', 'AI', 'From drive', 'react'],
  ['LT408', 'Reactor level', 'AI', 'Endress+Hauser Micropilot FMR radar', 'react'],
  ['FT409', 'Process water flow', 'AI', 'Promag H', 'react'],
  ['FT410', 'KOH dose mass flow', 'AI', 'Endress+Hauser Promass coriolis', 'react'],
  ['P411', 'KOH dosing pump', 'AO', 'Grundfos DDA', 'react'],
  ['XV412', 'Reactor bottom outlet', 'DO', 'Alfa Laval butterfly with feedback', 'react'],
  ['P501', 'Decanter feed pump speed', 'AO', 'Seepex PC pump, SINAMICS G120', 'separate'],
  ['FT502', 'Decanter feed flow', 'AI', 'Promag H', 'separate'],
  ['SC503', 'Decanter status, bowl speed, torque', 'Bus', 'Decanter PLC on PROFINET', 'separate'],
  ['PDT504', 'Bag filter differential pressure', 'AI', 'Endress+Hauser Cerabar pair', 'separate'],
  ['M505', 'Cake screw', 'DO', 'Motor starter', 'residue'],
  ['LSH506', 'Residue bay full', 'DI', 'Radar level switch', 'residue'],
  ['TT601', 'Extract out of heat recovery', 'AI', 'iTHERM', 'cool'],
  ['TT602', 'Extract to tanks', 'AI', 'iTHERM', 'cool'],
  ['TT603', 'Buffer tank temperature', 'AI', 'iTHERM', 'cool'],
  ['LT604', 'Buffer tank level', 'AI', 'Radar', 'cool'],
  ['M605', 'Dry cooler fans', 'DO', 'EC fans on Modbus', 'cool'],
  ['LT701', 'Stabilisation tank level', 'AI', 'Radar', 'stabilise'],
  ['AT702', 'Stabilisation pH', 'AI', 'Memosens', 'stabilise'],
  ['DT703', 'Density or solids', 'AI', 'Anton Paar L Dens or inline refractometer', 'stabilise'],
  ['P704', 'Trim dosing pumps (KOH, acid, preservative)', 'DO', 'Grundfos DDA (3)', 'stabilise'],
  ['HS705', 'Batch release', 'SCADA', 'Ignition screen with user login', 'stabilise'],
  ['LT801', 'Storage tank levels (3)', 'AI', 'VEGAPULS radar', 'store'],
  ['TT802', 'Storage tank temperatures (3)', 'AI', 'iTHERM', 'store'],
  ['M803', 'Storage mixers (3)', 'DO', 'Motor starters', 'store'],
  ['XV804', 'Tank outlet valves (3)', 'DO', 'Alfa Laval with feedback', 'store'],
  ['WT901', 'IBC filler scale', 'Bus', 'Filler PLC', 'fill'],
  ['WT902', 'Drum filler heads (2)', 'Bus', 'Filler PLC', 'fill'],
  ['PR903', 'Label printer batch data', 'Bus', 'Ethernet', 'fill'],
  ['PT1001', 'Steam pressure', 'AI', 'Cerabar', 'utilities'],
  ['SB1002', 'Boiler status and alarms', 'Bus', 'Boiler controller', 'utilities'],
  ['PT1003', 'Compressed air pressure', 'AI', 'Cerabar', 'utilities'],
  ['FT1004', 'Mains water meter', 'AI', 'Pulse meter', 'utilities'],
  ['FT1005', 'Effluent flow and sample trigger', 'AI', 'Promag W', 'utilities'],
  ['AT1006', 'Effluent pH', 'AI', 'Memosens', 'utilities'],
  ['ES1007', 'Emergency stops (8)', 'DI', 'F IO, two channel', 'utilities'],
  ['EM1008', 'Power meter', 'Bus', 'Siemens SENTRON PAC', 'utilities']
];

// ---------------------------------------------------------------------------
// Shed layout, in metres. Building 36 m × 20 m with 8 m eaves, plus a yard.
// ---------------------------------------------------------------------------
export const SHED = {
  length: 36,
  width: 20,
  eaves: 8,
  why: [
    'Eaves of 8 m let the tipping hopper discharge high enough to feed the washer and leave room for a reactor, its agitator motor and an access platform.',
    'The wet end (intake, washing, cutting) sits on its own drained floor with a 1 in 80 fall to channel drains, so salt and sand never reach the clean end.',
    'Flow runs in a U: dirty seaweed in through the west door, product out through the south loading door, residue out the back. Nothing crosses back.',
    'All tanks stand in a bund sized to 110% of the biggest tank.',
    'An Údarás na Gaeltachta factory unit is worth asking about; OGT leases its Kilcar plant from Údarás [4].'
  ],
  zones: [
    { id: 'z-intake', name: 'Intake bay (wet floor)', x: 0, y: 0, w: 8, h: 10, kind: 'wet' },
    { id: 'z-wet', name: 'Washing and cutting (wet floor)', x: 8, y: 0, w: 14.5, h: 6, kind: 'wet' },
    { id: 'z-process', name: 'Extraction and separation', x: 22.5, y: 0, w: 13.5, h: 10.5, kind: 'process' },
    { id: 'z-tanks', name: 'Tank bund', x: 25, y: 11, w: 11, h: 6, kind: 'tanks' },
    { id: 'z-fill', name: 'Filling and warehouse', x: 8, y: 11, w: 17, h: 9, kind: 'fill' },
    { id: 'z-util', name: 'Plant room', x: 0, y: 10, w: 8, h: 5, kind: 'util' },
    { id: 'z-office', name: 'Office, lab, welfare (mezzanine above)', x: 0, y: 15, w: 8, h: 5, kind: 'office' },
    { id: 'z-cip', name: 'CIP', x: 8, y: 6.5, w: 5, h: 4, kind: 'util' },
    { id: 'z-free', name: 'Spare floor for Phase 2', x: 13.5, y: 6.5, w: 9, h: 4, kind: 'spare' }
  ],
  // Equipment: rect or circle, linked to a stage
  equipment: [
    { stage: 'intake', label: 'Weighed wash hopper', x: 1.2, y: 2, w: 4, h: 3.5 },
    { stage: 'intake', label: 'Sump', x: 1.2, y: 6.2, w: 2, h: 1.4 },
    { stage: 'wash', label: 'Incline conveyor', x: 5.4, y: 3, w: 3.4, h: 1 },
    { stage: 'wash', label: 'Drum washer', x: 9, y: 1.5, w: 6.5, h: 2.6 },
    { stage: 'wash', label: 'Dewater screen', x: 15.8, y: 1.6, w: 2.6, h: 2.2 },
    { stage: 'cut', label: 'Wet cutter', x: 18.7, y: 1.8, w: 1.8, h: 1.8 },
    { stage: 'cut', label: 'Buffer hopper', x: 20.8, y: 1.5, w: 2.2, h: 2.4 },
    { stage: 'react', label: 'Reactor 1', cx: 25.5, cy: 3, r: 1.6 },
    { stage: 'react', label: 'Reactor 2', cx: 29.5, cy: 3, r: 1.6, phase2: true },
    { stage: 'react', label: 'KOH skid', x: 32.5, y: 1, w: 3, h: 2.2 },
    { stage: 'separate', label: 'Decanter', x: 24, y: 7, w: 5, h: 1.6 },
    { stage: 'separate', label: 'Bag filters', x: 29.5, y: 7, w: 1.8, h: 1.6 },
    { stage: 'cool', label: 'Plate HX', x: 31.8, y: 7, w: 1.6, h: 1.6 },
    { stage: 'cool', label: 'Hot water', cx: 34.5, cy: 5.5, r: 1.1 },
    { stage: 'stabilise', label: 'Stabilise', cx: 27, cy: 14, r: 1.3 },
    { stage: 'store', label: 'Tank A', cx: 30.2, cy: 12.8, r: 1.3 },
    { stage: 'store', label: 'Tank B', cx: 33.6, cy: 12.8, r: 1.3 },
    { stage: 'store', label: 'Tank C', cx: 31.9, cy: 15.6, r: 1.3 },
    { stage: 'fill', label: 'IBC filler', x: 21, y: 12, w: 3, h: 3 },
    { stage: 'fill', label: 'Drum filling line', x: 12, y: 12.5, w: 8.5, h: 1.6 },
    { stage: 'fill', label: 'Pallet store', x: 9, y: 15.5, w: 15, h: 3.8 },
    { stage: 'residue', label: 'Screw', x: 28.3, y: 8.8, w: 1.2, h: 2 },
    { stage: 'utilities', label: 'Steam generator', x: 0.8, y: 10.6, w: 3.2, h: 2 },
    { stage: 'utilities', label: 'MCC and PLC', x: 4.5, y: 10.6, w: 3, h: 1.2 },
    { stage: 'utilities', label: 'Compressor', x: 4.5, y: 12.4, w: 2.8, h: 1.4 },
    { stage: 'utilities', label: 'CIP tanks', x: 8.8, y: 7.2, w: 3.4, h: 2.4 },
    { stage: 'evap', label: 'Evaporator (Phase 2)', x: 15, y: 7, w: 6, h: 3, phase2: true }
  ],
  doors: [
    { label: 'Intake door 5 m', x: 0, y: 1.5, len: 5, side: 'west' },
    { label: 'Loading door 4 m', x: 16, y: 20, len: 4, side: 'south' },
    { label: 'Residue', x: 27.5, y: 10.5, len: 2.5, side: 'internal' }
  ],
  yard: [
    'Tipper turning and set down area at the intake door, about 20 m × 15 m.',
    'Covered residue trailer bay at the back wall.',
    'LPG tank or wood chip store, at the distances the gas supplier sets.',
    'Below ground sand trap and settlement tank (about 20 m³) with a sampling chamber before discharge.',
    'Parking for 6 cars and an articulated lorry for IBC dispatch.'
  ]
};

export const UTILITIES = [
  {
    name: 'Electricity',
    detail: (m, v) => `About ${fmt(m.connectedKW)} kW connected, so ask ESB Networks for a three phase supply of at least ${fmt(Math.ceil((m.connectedKW * 0.7) / 10) * 10 + 20)} kVA. Use about ${fmt(m.batchesPerDay > 0 ? m.batch.elecKWhBatch : 0)} kWh a batch.`,
    src: 'estimate'
  },
  {
    name: 'Heat',
    detail: (m, v) => `${HEAT_SOURCES[v.heatSource].name}, ${v.boilerKW} kW. Each batch needs about ${fmt(m.batch.heatKWh)} kWh of heat${v.heatRecovery ? ' with heat recovery' : ''}, so it reaches ${v.tempC} °C in about ${fmt(m.batch.heatH, 1)} h. Steam at 3 to 5 bar in the jacket. A packaged steam generator (Clayton, Babcock Wanson or Byworth) needs less water treatment and attention than a fire tube boiler.`,
    src: 'estimate'
  },
  {
    name: 'Water',
    detail: (m) => `About ${fmt(m.batch.washWaterM3 + m.batch.cipWaterM3 + m.batch.processWaterM3, 1)} m³ a batch: ${fmt(m.batch.processWaterM3, 1)} m³ goes into the product, the rest is washing and cleaning. Mains supply with a break tank, or a bored well with UV treatment.`,
    src: 'estimate'
  },
  {
    name: 'Compressed air',
    detail: () => 'A 5.5 kW screw compressor with a dryer and a 500 L receiver runs the valves and slide gates at 6 to 7 bar.',
    src: 'estimate'
  },
  {
    name: 'Effluent',
    detail: (m) => `About ${fmt(m.batch.effluentM3, 1)} m³ a batch of salty wash water and CIP rinse. It passes a sand trap and settlement tank, is pH checked and goes to sewer under an Uisce Éireann trade effluent licence, or to water under a county council discharge licence. Evaporator condensate is clean and is reused for washing.`,
    src: 'estimate'
  },
  {
    name: 'Chemicals',
    detail: (m) => `Potassium hydroxide about ${fmt(m.batch.koh)} kg a batch, bought as 50% solution in IBCs (no dust, easy to dose) or as flake. Stored in a bund away from acids. Caustic and acid for CIP.`,
    src: 'estimate'
  }
];

export const STAFF = [
  { role: 'Plant operator (process lead)', fte: 1, does: 'Starts the recipe, watches SCADA, takes samples, does CIP checks and small maintenance.' },
  { role: 'Operator (intake, filling and dispatch)', fte: 1, does: 'Meets harvesters, scans dockets, fills IBC and drums, moves pallets, loads lorries.' },
  { role: 'Quality and lab (part time)', fte: 0.5, does: 'Tests each batch, keeps the batch records for FPR and organic audits.' },
  { role: 'Maintenance and controls', fte: 0, does: 'Service contract with the integrator and machine suppliers, plus remote support through the VPN.' },
  { role: 'Owners', fte: 0, does: 'Fechín and their brother run sales, buying and the books (not counted in wages).' }
];

export const RESIDUE = [
  {
    name: 'Seaweed soil conditioner or compost',
    how: 'Sell or give the wet cake to a composting site or mix it with green waste into a seaweed compost for gardens and turf top dressing.',
    good: 'Least kit needed, fits the turf brand. Ascophyllum residue still carries fibre, minerals and some alginate.',
    watch: 'Wet cake is heavy and smells if left. Needs the compost site to accept it, or an EPA by product notification.',
    fit: 'Best first choice',
    src: 'estimate'
  },
  {
    name: 'Dried seaweed pellet fertiliser',
    how: 'Dry the cake in a belt dryer and pellet it as a slow release soil improver, sold in 20 kg bags to the same customers.',
    good: 'A second product from the same seaweed, stores well.',
    watch: 'Drying 70% water is expensive: roughly 0.8 to 1 kWh of heat a kg of water. Only pays at Phase 2 scale.',
    fit: 'Phase 2',
    src: 'estimate'
  },
  {
    name: 'Animal feed meal',
    how: 'OGT dries and bags its solids as an animal feed additive (PhylFeed) [4].',
    good: 'Proven in Ireland by OGT.',
    watch: 'Needs feed business registration with the Department of Agriculture, steady quality and a dryer. KOH treated residue needs testing for minerals before feed use.',
    fit: 'Later, once proven',
    src: 'sourced'
  },
  {
    name: 'Land spreading on local farms',
    how: 'Spread on grassland as a soil improver, as seaweed has been in Connemara for centuries.',
    good: 'Cheapest outlet, local, near zero haulage.',
    watch: 'Needs a nutrient management plan and the EPA by product route or a waste licence. Not in the closed period.',
    fit: 'Back up outlet',
    src: 'estimate'
  },
  {
    name: 'Second extraction',
    how: 'Run the cake through a second short hot water wash to pull out more solids, as the KOH liquor reuse in WO 2012/123422 shows [7].',
    good: 'More litres from the same seaweed.',
    watch: 'Weaker liquid, so it only pays with the evaporator.',
    fit: 'Phase 2 trial',
    src: 'sourced'
  }
];

export const COMPLIANCE = [
  'CE mark under the EU Fertilising Products Regulation as PFC 6(A) non microbial plant biostimulant, CMC 2 plant extracts [16]. Needs a notified body only for some claims; keep batch records from day one.',
  'Organic: seaweed extracted with water, acid or alkaline solution is allowed in EU organic farming [17]. Keep KOH to what is needed; in US organic rules the plant to KOH ratio must stay above 3.2 to 1 [3].',
  'Planning permission for change of use, and a fire certificate for the building.',
  'Trade effluent licence (Uisce Éireann) or discharge licence (county council) for the wash water.',
  'Supply: buy only from licensed harvesters and keep the docket trail; harvesting licences on the west coast are under public scrutiny.'
];

// Plain number format for the page
export function fmt(v, dp = 0) {
  if (v == null || !Number.isFinite(v)) return '';
  return Number(v).toLocaleString('en-IE', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function euro(v) {
  if (v == null || !Number.isFinite(v)) return '';
  const a = Math.abs(v);
  const s = a >= 1e6 ? `€${Number((a / 1e6).toFixed(2))}m` : a >= 1e3 ? `€${Math.round(a / 1000)}k` : `€${Math.round(a).toLocaleString('en-IE')}`;
  return v < 0 ? `minus ${s}` : s;
}

// ---------------------------------------------------------------------------
// Growth levels: from brewing in an IBC to a €500m group. Litres, seaweed and (for levels 3 and 4)
// build cost are worked out by the plant model from each level's preset, just below the list.
// Price is the average realised euro a litre ex VAT, falling as more goes wholesale and to farms.
// All figures are estimates unless a source number is given.
// ---------------------------------------------------------------------------
export const GROWTH = [
  {
    level: 1,
    name: 'IBC brewing',
    tagline: 'Prove the product by hand in a farm shed',
    place: 'A farm or yard shed of 40 to 80 m² with a concrete floor, a drain, ordinary power and a tap, kept out of frost.',
    kit: [
      'Food grade 1,000 L IBCs as brew tanks, each with a big 200 µm nylon brewing bag hung inside (like brew in a bag home brewing) so the seaweed lifts out in one go',
      'A lid for each IBC and a paddle on a heavy drill for the daily stir',
      'Electric garden shredder or a second hand vegetable chopper to cut the seaweed',
      'Chain hoist or the loader on a tractor to lift the bag out and let it drain',
      'Duplex bag filter and a small pump to drain the brew into a clean IBC',
      'Hand filling tap, scales, pH meter and refractometer',
      'Full KOH safety kit: face shield, gloves, apron, eye wash'
    ],
    recipe: 'No heat at all. Finely chopped seaweed steeps cold in water with a little KOH (about 1.5% of the seaweed weight) for about a week, stirred once a day. Kelpak is made without heat [22] and garden steeps take 2 to 4 weeks [24]. Expect a weaker extract of about 4% solids against 8% from the hot recipe (estimate).',
    automation: 'None. A thermometer, a pH meter and a batch sheet.',
    batch: 'About 380 kg seaweed and 460 L water in each of two IBCs, about 600 L of product per IBC a week',
    staff: 'Fechín and your brother, part time',
    capex: [4000, 12000],
    price: 8,
    sources: [20, 22, 23, 24],
    moveUp: 'Move on when you sell out a season, or orders pass about 30,000 L a year and trials prove the product works on turf.',
    risks: 'Slow, at a week a batch, and a weaker extract that varies with the weather. A cold brew can start to ferment if the pH falls, so check it daily. KOH still needs gloves and a face shield. Fine for trials and the first customers, not for big contracts.'
  },
  {
    level: 2,
    name: 'Small batch unit',
    tagline: 'A real tank, still hands on',
    place: 'A rented unit or farm shed of 150 to 250 m² with a wet area and a separate clean filling corner.',
    kit: [
      'Used 2 to 3 m³ jacketed stainless vat (old dairy and cheese vats are common in Ireland) with an agitator',
      'Small electric or LPG boiler, 40 to 60 kW',
      'Small wet grinder in place of the shredder',
      'Bag press or small screw press to squeeze the spent seaweed, then bag filters',
      'Stainless or plastic IBCs for storage',
      'Semi automatic filler for 5 L and 20 L drums on a platform scale',
      'Bench lab: pH, refractometer, viscometer, drying oven'
    ],
    recipe: 'The full alkaline recipe from the model: 85 °C, KOH at about 3% of fresh weight, 3 hour hold [1] [6].',
    automation: 'A small PLC or temperature controller on the vat with a data logger, so every batch has a record for the FPR file.',
    batch: 'About 1.2 t seaweed, about 2,400 L of product',
    staff: '1 to 2 paid people plus the owners',
    capex: [60000, 150000],
    price: 7,
    sources: [1, 6],
    moveUp: 'Move on when you have about 150,000 L a year of firm orders, a distributor contract or the first export customer.',
    risks: 'Still a lot of lifting and hand filling. Capacity tops out around the Irish turf market.'
  },
  {
    level: 3,
    name: 'First automated factory',
    tagline: 'The plant on the other tabs',
    place: 'A 36 m × 20 m shed (720 m²) with 8 m eaves, ideally an Údarás na Gaeltachta unit [4].',
    kit: [
      'Weighed tipping wash hopper, drum washer, wet cutter',
      'One 5 m³ jacketed reactor on load cells',
      'Decanter centrifuge (used is fine), bag filters, heat recovery',
      'Stainless storage tanks, IBC and drum fillers',
      'Siemens S7-1500 and Ignition SCADA'
    ],
    recipe: 'Alkaline extraction at 85 °C, standardised to 8% solids like OGT Phylgreen [4].',
    automation: 'Full recipe control, SCADA, phone alarms. People only tip loads, release batches and fill.',
    batch: 'About 2 t seaweed, about 4,300 L of product',
    staff: '2 to 3 paid people',
    capex: [1200000, 2600000],
    price: 6,
    sources: [1, 4, 6],
    moveUp: 'Move on at about 500,000 L a year of sales, or when farm, horticulture and export customers want a stronger concentrate.',
    risks: 'Capex is high for the volume, so it needs steady sales beyond Irish turf to pay back.'
  },
  {
    level: 4,
    name: 'Growth factory',
    tagline: 'Concentrate for export and farms',
    place: 'Same site extended, or a 1,500 m² building.',
    kit: [
      'Two 10 m³ reactors',
      'Evaporator to make a 15% concentrate, as OGT does [4]',
      'Bigger decanter, more storage tanks',
      'Automatic drum line with palletiser',
      'Residue going to compost or a contract dryer'
    ],
    recipe: 'Same recipe, concentrated to 15% for export so freight costs less per unit of product.',
    automation: 'As level 3 plus an automatic filling and palletising line.',
    batch: 'About 4 t seaweed a batch, four batches a day',
    staff: '6 to 10 people over two shifts',
    capex: [2500000, 5500000],
    price: 4.5,
    sources: [4],
    moveUp: 'Move on at about 3 million litres a year, with distributors in several countries and the farm market open.',
    risks: 'A 15% concentrate takes about twice the seaweed per litre, so this level needs about 4,000 t a year, a fifth or more of the whole Irish cut [21]. Long term harvester contracts matter.'
  },
  {
    level: 5,
    name: 'Industrial plant',
    tagline: 'A big Irish plant with by products',
    place: 'A purpose built plant of about 3,000 to 4,000 m² on 2 to 3 ha near a port.',
    kit: [
      'Four or more 20 m³ reactors or a continuous extraction line',
      'Two decanters, a disc stack clarifier and an MVR evaporator',
      'Spray dryer for soluble powder (lighter to ship)',
      'Residue dryer and pellet line: second product line',
      'Robotic palletising, automated warehouse, on site QC and R&D lab'
    ],
    recipe: 'Several recipes: turf liquid, farm concentrate, soluble powder and pellets.',
    automation: 'Plant wide SCADA with MES batch tracking, energy management and planned maintenance.',
    batch: 'Continuous or many batches a day, 24 hours',
    staff: '25 to 40 people',
    capex: [15000000, 30000000],
    price: 4,
    sources: [21],
    moveUp: 'Move on when Irish seaweed supply runs short or overseas customers want product made nearer to them.',
    risks: 'About 18,000 t a year is close to all the Ascophyllum cut in Ireland today [21]. Supply, harvesting licences and community trust become the main limit, not machines.'
  },
  {
    level: 6,
    name: 'International group',
    tagline: 'The €500m business',
    place: 'Three to five plants near seaweed coasts (for example Ireland, Scotland, Norway, Iceland and Atlantic Canada), plus farmed seaweed supply.',
    kit: [
      'A level 5 plant in each region',
      'Shared R&D centre for new extracts and field trials',
      'Own seaweed farms and long term harvest contracts',
      'Concentrates and powders shipped to distributors worldwide'
    ],
    recipe: 'A product range for turf, farms, orchards and greenhouses, with branded and own label lines.',
    automation: 'Group wide data, remote monitoring of every plant from one control centre.',
    batch: 'Many plants running continuously',
    staff: '200 to 300 people',
    capex: [80000000, 150000000],
    price: 5,
    sources: [11, 21],
    moveUp: 'The top of the ladder. At about €500m Oramara would be one of the biggest seaweed biostimulant makers in the world, alongside Acadian, which already runs plants in Canada, Ireland and Scotland [11].',
    risks: 'About 90,000 t of seaweed a year is four to five times the whole Irish Ascophyllum cut [21], so most supply has to come from other countries and farmed seaweed. Growth like this usually needs outside investors.'
  }
];

// Fill in each level's litres, seaweed and build cost from the plant model, so the ladder and the model agree
const roundSig = (x) => {
  if (!x) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1);
  return Math.round(x / p) * p;
};
for (const g of GROWTH) {
  const v = { ...DEFAULTS, ...PRESETS[`l${g.level}`].values, level: g.level };
  const m = computePlant(v);
  g.capacityL = roundSig(m.year.litres);
  g.seaweedT = roundSig(m.year.seaweedT);
  g.litresPerBatch = m.batch.litres;
  g.weeksPerYear = v.weeksPerYear;
  g.batchesPerWeek = m.batchesPerYear / v.weeksPerYear; // across all plants, at full output
  if (g.level === 3 || g.level === 4) g.capex = capexTotals(v, g.level === 3).total.map(roundSig);
}
