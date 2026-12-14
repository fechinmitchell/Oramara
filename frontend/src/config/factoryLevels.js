// oramara/frontend/src/config/factoryLevels.js
// What the factory looks like at each growth level: process steps, machines, controls, shed,
// utilities, staff, build cost lines and residue. Level 3 is the base in factory.js; every other
// level overrides the parts that change. levelView(level) gives the Factory page one merged view.
import { CONTROL_CHOICE, IO_LIST, RESIDUE, SHED, STAFF, STAGES, UTILITIES, HEAT_SOURCES, capexTotals, fmt } from './factory.js';

// ---------------------------------------------------------------------------
// Process stages per level. Same ten steps in the same order, so the flow drawing and the batch
// run work at every level; the kit and the hands on work change.
// ---------------------------------------------------------------------------
const STAGES_L1 = {
  intake: {
    name: 'Unload and weigh by hand',
    short: 'Unload',
    what: 'Seaweed arrives in bulk bags or a trailer. You fork or shovel it into 90 L mesh crates and weigh each crate on a platform scale, writing the weights on the batch sheet.',
    machine: 'Platform scale (300 kg), mesh crates, forks and a pallet truck.',
    makes: 'Any agri or catering supplier.',
    size: (b) => `${fmt(b.seaweed)} kg a batch, about ${fmt(Math.ceil(b.seaweed / 35))} crates`,
    settings: ['Write harvester, bay and date on the sheet', 'Use within 24 hours of cutting'],
    human: 'All by hand: about 45 minutes a batch.'
  },
  wash: {
    name: 'Rinse in crates',
    short: 'Rinse',
    what: 'The crates sit on a slatted pallet over a drain while you hose them down with fresh water, shaking out sand, stones and shells. Three rinses, as OGT triple washes [4].',
    machine: 'Pressure washer or hose with a fan nozzle, slatted rinse stand over a floor drain.',
    makes: 'Kärcher or any farm pressure washer.',
    size: () => 'About 1 m³ of water a batch',
    settings: ['Three rinses', 'Pick out stones and plastic by hand'],
    human: 'By hand: about 30 minutes.'
  },
  cut: {
    name: 'Chop',
    short: 'Chop',
    what: 'An electric garden shredder chops the rinsed seaweed into a tub. With no heat to break the cells open, the chopping does that job: the finer the pieces, the more comes out in the cold steep. Kelpak, a leading seaweed biostimulant, is made by bursting the cells without heat [22], and low temperature milling is an established way to make liquid seaweed extract [23].',
    machine: 'Electric quiet shredder (2.5 kW) or a second hand vegetable chopper; put it through twice.',
    sources: [22, 23],
    makes: 'Bosch AXT or Stihl GHE garden shredders.',
    size: () => 'About 300 to 500 kg an hour',
    settings: ['Aim for pieces under 1 cm', 'Two passes through the shredder'],
    human: 'By hand: about 40 minutes.'
  },
  react: {
    name: 'Cold steep in the IBC with a brewing bag',
    short: 'Steep',
    what: 'A 1,000 L IBC with the top cut out holds a big 200 µm nylon brewing bag, like brew in a bag home brewing. Fill it with cold water, stir in a little KOH, tip the chopped seaweed into the bag and put the lid on. No heat at all: it steeps at shed temperature for about a week, with a quick stir once a day. A garden seaweed steep takes 2 to 4 weeks [24]; the KOH speeds it up and keeps the pH high so the brew does not go off. BioAtlantis also extracts fresh Irish Ascophyllum without cooking it [23]. Two IBCs steep side by side, so each brew day you empty and refill both.',
    machine: 'Food grade 1,000 L IBCs with lids, 200 µm nylon brewing bags with lifting loops, a paddle on a drill for the daily stir.',
    makes: 'Schütz or Werit food grade IBC, custom brew bags from a filter bag maker.',
    size: (b, v) => `${v.reactors} IBC${v.reactors > 1 ? 's' : ''}, ${fmt(b.seaweed)} kg seaweed each, steeping ${fmt(v.holdH / 24, 0)} days at about ${v.tempC} °C`,
    settings: [],
    human: 'Adding KOH and the seaweed by hand, then 5 minutes a day stirring. Face shield and gloves for the KOH.',
    sources: [22, 23, 24]
  },
  separate: {
    name: 'Lift the bag and drain',
    short: 'Lift bag',
    what: 'A chain hoist on a beam (or the tractor loader) lifts the brewing bag out of the IBC and holds it above so the liquid drains back through the mesh. A small pump then pushes the brew through a bag filter into a clean IBC.',
    machine: 'Chain hoist on a beam or gantry, small pump, 100 µm then 50 µm bag filters.',
    makes: 'Any lifting supplier; filter bags from Eaton or Pall.',
    size: () => 'About 1 hour a batch',
    settings: ['Let the bag drain 20 minutes', 'Squeeze it with a board for more yield'],
    human: 'By hand with the hoist.'
  },
  cool: {
    name: 'Settle overnight',
    short: 'Settle',
    what: 'Nothing to cool, because nothing was heated. The filtered brew sits overnight so the fine bits settle, then you run the clear liquid off the tap above the sludge.',
    machine: 'None.',
    makes: '',
    size: () => 'Overnight',
    settings: ['Run off above the sludge line'],
    human: 'None.'
  },
  stabilise: {
    name: 'Check and adjust',
    short: 'Check',
    what: 'Next morning you check pH with a meter and solids with a refractometer, add a little water to bring it to the label strength and write it all on the batch sheet. Keep a 1 L sample of each batch.',
    machine: 'Handheld pH meter, Brix refractometer, kitchen scale, sample bottles.',
    makes: 'Hanna or Mettler pH meter.',
    size: (b) => `About ${fmt(b.litres)} L at ${fmt(b.finalSolids * 100, 1)}% solids`,
    settings: ['pH 8 to 10', 'Solids to label strength', 'Sour smell or pH under 7 means it fermented: do not sell it'],
    human: 'By hand: about 20 minutes.'
  },
  store: {
    name: 'Store in IBCs',
    short: 'Store',
    what: 'Finished product stays in a clean, covered IBC on a spill pallet until it is filled.',
    machine: 'Clean IBCs on a spill pallet.',
    makes: '',
    size: () => '1 to 3 IBCs',
    settings: ['Out of frost and direct sun'],
    human: 'None.'
  },
  fill: {
    name: 'Fill drums by hand',
    short: 'Fill',
    what: 'Drums are filled from the IBC tap on a scale, capped by hand and labelled with the batch number. IBC customers get the IBC itself.',
    machine: 'IBC tap with a hose, bench scale, labels printed at home.',
    makes: '',
    size: () => 'About 30 drums an hour',
    settings: ['Fill by weight'],
    human: 'All by hand.'
  },
  residue: {
    name: 'Spent seaweed',
    short: 'Residue',
    what: 'The drained bag is tipped onto a compost heap or into a trailer for a local farmer to spread.',
    machine: 'Trailer or compost bay.',
    makes: '',
    size: (b) => `About ${fmt(b.cake)} kg a batch`,
    settings: [],
    human: 'By hand.'
  }
};

const STAGES_L2 = {
  intake: {
    name: 'Tip and weigh',
    short: 'Intake',
    what: 'The harvester tips into a stainless tub on a platform scale, or you tip bulk bags with a forklift. Weights go into the data logger with the batch number.',
    machine: 'Stainless tipping tub (2 m³) on a 2 t platform scale, forklift.',
    makes: 'Local fabricator; scale from Avery Weigh Tronix or Marsden.',
    size: (b) => `${fmt(b.seaweed)} kg a batch`,
    settings: ['Log harvester and bay'],
    human: 'Forklift driver: about 20 minutes.'
  },
  wash: {
    name: 'Wash in a tub',
    short: 'Wash',
    what: 'A stainless wash tub with a perforated false floor and a spray bar rinses the load three times, draining to a sump with a stone trap.',
    machine: 'Stainless wash tub with false floor, spray bar and sump pump.',
    makes: 'Local stainless fabricator.',
    size: () => 'One batch at a time',
    settings: ['Three rinses'],
    human: 'Start the rinse by hand, empty the stone trap.'
  },
  cut: {
    name: 'Wet grinding',
    short: 'Grind',
    what: 'A small wet grinder chops the seaweed and pumps it into the vat.',
    machine: 'Small wet grinder with a hopper, fed by hand or forklift.',
    makes: 'Vogelsang XRipper or a used meat or vegetable mincer.',
    size: () => 'About 1 to 2 t an hour',
    settings: ['Pieces of 5 to 10 mm, like the KOH patent [6]'],
    human: 'Feeding the hopper: about 40 minutes.'
  },
  react: {
    name: 'Jacketed vat',
    short: 'Vat',
    what: 'A used 3 m³ jacketed stainless dairy or cheese vat with its own agitator does the extraction at the full recipe: about 85 °C with KOH for 3 hours [1] [6]. A small boiler heats the jacket. A temperature controller holds the set point and logs it.',
    machine: 'Used 3 m³ jacketed 316 stainless vat with agitator, 60 kW LPG or electric boiler, temperature controller and logger.',
    makes: 'Used dairy kit dealers in Ireland and the UK; controller from Eurotherm or a small Siemens LOGO!.',
    size: (b, v) => `1 × ${v.reactorM3} m³ vat, ${fmt(b.seaweed / 1000, 2)} t seaweed a batch`,
    settings: [],
    human: 'Weigh and add KOH solution, set the recipe on the controller.'
  },
  separate: {
    name: 'Press and filter',
    short: 'Press',
    what: 'The slurry is pumped to a small screw press or a bag press that squeezes out the liquid, then through duplex 50 µm bag filters.',
    machine: 'Small screw press (or a hydraulic bag press), slurry pump, duplex bag filters.',
    makes: 'Vincent Corporation or PTZ screw press, used fruit and cider presses also work.',
    size: (b, v) => `About ${fmt(b.decantH, 1)} h a batch`,
    settings: ['Press while still warm', 'Change filter bags on high pressure'],
    human: 'Watch the press, change bags.'
  },
  cool: {
    name: 'Cool',
    short: 'Cool',
    what: 'A small plate heat exchanger on mains water cools the extract on its way to the tank.',
    machine: 'Small plate heat exchanger.',
    makes: 'Alfa Laval or SWEP.',
    size: () => 'Down to under 30 °C',
    settings: [],
    human: 'None.'
  },
  stabilise: {
    name: 'Check, adjust and release',
    short: 'Check',
    what: 'Bench lab checks pH, solids and viscosity. You trim the batch to the label strength and sign it off on the batch record.',
    machine: 'Bench pH meter, refractometer, viscometer, drying oven.',
    makes: 'Hanna, Mettler Toledo, Brookfield.',
    size: (b) => `About ${fmt(b.litres)} L at ${fmt(b.finalSolids * 100, 1)}% solids`,
    settings: ['pH 8 to 10'],
    human: 'By hand: about 30 minutes.'
  },
  store: {
    name: 'Store in IBCs or a tank',
    short: 'Store',
    what: 'Released batches go into clean IBCs or a used 5 m³ stainless tank on a bund.',
    machine: 'IBCs on spill pallets, or a used stainless tank.',
    makes: '',
    size: () => '5 to 10 m³',
    settings: [],
    human: 'None.'
  },
  fill: {
    name: 'Semi automatic filling',
    short: 'Fill',
    what: 'A semi automatic gravimetric filler fills each drum to weight when the operator presses the button. Caps by hand, labels from a small label printer.',
    machine: 'Single head gravimetric drum filler, label printer.',
    makes: 'Feige or a UK packaging supplier.',
    size: () => 'About 60 drums an hour',
    settings: ['Fill by weight'],
    human: 'One person places, caps and stacks.'
  },
  residue: {
    name: 'Press cake',
    short: 'Residue',
    what: 'Press cake drops into a skip or trailer for compost or land spreading.',
    machine: 'Skip or trailer.',
    makes: '',
    size: (b) => `About ${fmt(b.cake)} kg a batch`,
    settings: [],
    human: 'Swap the skip when full.'
  }
};

const STAGES_L4 = {
  react: {
    name: 'Two alkaline extraction reactors',
    what: 'Two 10 m³ jacketed reactors run staggered, so one heats while the other empties. Same recipe as level 3: about 85 °C with KOH, under normal pressure.'
  },
  cool: {
    name: 'Heat recovery and evaporator',
    short: 'Evaporate',
    what: 'Heat recovery as at level 3, then a mechanical vapour recompression (MVR) evaporator boils off water under vacuum at 50 to 60 °C to make a 15% concentrate, as OGT does with its evaporator [4]. The clean condensate goes back to washing.',
    machine: 'Plate heat exchangers, hot water buffer, MVR or two effect falling film evaporator.',
    makes: 'GEA, Alfa Laval or SPX Flow (APV).',
    size: (b) => `About ${fmt(b.evaporated)} kg of water off a batch`
  },
  fill: {
    name: 'Automatic filling and palletising',
    what: 'An automatic drum line denests, fills, caps, labels and palletises; a pallet wrapper finishes the load. IBCs fill on a scale station.',
    machine: 'Inline gravimetric filler, capper, labeller, robot palletiser, pallet wrapper.',
    makes: 'Feige, Krones or Sidel lines; Fanuc or ABB palletising robot.',
    size: () => 'About 400 drums an hour',
    human: 'One person feeds empties and moves pallets.'
  }
};

const STAGES_L5 = {
  intake: {
    name: 'Reception bunker',
    what: 'Lorries tip into a walking floor reception bunker on a weighbridge. Every load is weighed and sampled, then a walking floor feeds the wash lines continuously.',
    machine: 'Weighbridge, 100 m³ walking floor bunker, metal detector.',
    makes: 'Precia Molen or Avery weighbridge; Keith or Cargo Floor walking floor.',
    size: (b) => `About ${fmt((b.seaweed * 9) / 1000)} t a day`,
    human: 'Weighbridge clerk and a loader driver.'
  },
  wash: {
    name: 'Twin wash lines',
    what: 'Two drum washer and dewatering lines run in parallel with full water recycling through a clarifier.',
    machine: 'Two drum washers, dewatering screens, water clarifier.',
    size: () => 'Two lines of 8 to 12 t/h'
  },
  cut: {
    name: 'Industrial size reduction',
    what: 'A prebreaker and disintegrator, the type Hosokawa sells for 12 to 20 t/h of wet seaweed [13], feeds weighed buffer silos for each reactor.',
    machine: 'Prebreaker and vertical disintegrator, buffer silos on load cells.',
    makes: 'Hosokawa Micron, Vogelsang.',
    size: () => '12 to 20 t/h'
  },
  react: {
    name: 'Reactor hall',
    what: 'Three 20 m³ jacketed reactors (or a continuous tubular extractor) run around the clock, heated by a steam boiler with economiser and full heat recovery.',
    machine: 'Three 20 m³ 316L jacketed reactors or a continuous extractor, steam boiler house.',
    size: (b, v) => `${v.reactors} × ${v.reactorM3} m³, ${fmt(b.seaweed / 1000, 1)} t seaweed a batch`
  },
  separate: {
    name: 'Decanters and clarifier',
    what: 'Two large decanters remove the solids, then a disc stack clarifier polishes the extract for a clear, nozzle safe product.',
    machine: 'Two decanters, disc stack separator, automatic filters.',
    makes: 'Alfa Laval, GEA or Flottweg.',
    size: (b, v) => `About ${fmt(b.decantH, 1)} h a batch through two machines`
  },
  cool: {
    name: 'Evaporator and dryer',
    short: 'Evaporate',
    what: 'A large MVR evaporator concentrates to 15% or more. Part of the concentrate goes on to a spray dryer for a soluble powder that ships at a fraction of the weight.',
    machine: 'MVR evaporator, spray dryer, powder packing.',
    makes: 'GEA, SPX Flow, Alfa Laval.',
    size: (b) => `About ${fmt((b.evaporated * 9) / 1000)} t of water off a day`
  },
  stabilise: {
    name: 'QC lab and release',
    what: 'An on site lab with HPLC and microbiology tests every batch; release is electronic in the MES.',
    machine: 'Inline analysers, QC lab.',
    human: 'QC team on each shift.'
  },
  store: {
    name: 'Tank farm',
    what: 'A bunded tank farm of six to eight 100 m³ stainless tanks plus bulk road tanker loading.',
    machine: 'Stainless tank farm, tanker loading bay.',
    size: () => '600 to 800 m³'
  },
  fill: {
    name: 'Packing hall',
    what: 'Two automatic drum lines, an IBC line, robot palletising and an automated warehouse feeding lorries and containers for export.',
    machine: 'Automatic lines, robots, automated warehouse.',
    makes: 'Feige, Krones; Swisslog or Kardex warehouse.',
    size: () => 'About 1,500 drums an hour',
    human: 'Line operators and forklift drivers on each shift.'
  },
  residue: {
    name: 'Residue dryer and pellet line',
    what: 'The decanter cake is dried and pelleted on site as a second product, a seaweed soil improver, or sold as feed meal like OGT [4].',
    machine: 'Belt dryer and pellet mill.',
    makes: 'Andritz, CPM or Kahl pellet mills.',
    size: (b) => `About ${fmt((b.cake * 9) / 1000, 1)} t of cake a day`
  }
};

const STAGES_L6 = {
  ...STAGES_L5,
  intake: {
    ...STAGES_L5.intake,
    what: `${STAGES_L5.intake.what} Each of the five plants works the same way; seaweed comes from local harvesters and the group's own seaweed farms.`
  }
};

function mergeStages(overrides) {
  return STAGES.map((s) => ({ ...s, ...(overrides[s.id] || {}) }));
}

// ---------------------------------------------------------------------------
// Batch run step names and how readings are taken at each level
// ---------------------------------------------------------------------------
const STEP_NAMES = {
  1: {
    tip: 'Fork the seaweed into crates and weigh them',
    drain: 'Let the crates drain on the rinse stand',
    rinse: 'Hose the crates three times',
    feed: 'Chop the seaweed into a tub with the shredder',
    dose: 'Cold water in the IBC, KOH stirred in, seaweed tipped into the brewing bag',
    heat: 'No heating: lid on and leave it',
    hold: 'Steeping at shed temperature, a quick stir once a day',
    decant: 'Hoist the bag out, drain it and pump the brew through the bag filter',
    stab: 'Check pH and solids by hand, adjust, write it on the batch sheet',
    store: 'Move to a clean IBC',
    fill: 'Fill drums from the tap on a scale',
    cip: 'Hose out the IBC and wash the bag'
  },
  2: {
    tip: 'Tip the load into the weighed tub',
    drain: 'Drain the tub',
    rinse: 'Three rinses with the spray bar',
    feed: 'Feed the wet grinder into the vat',
    dose: 'Water and KOH into the vat, agitator on',
    heat: 'Boiler heats the vat jacket',
    hold: 'Controller holds the set point',
    decant: 'Pump to the press, filter and cool',
    stab: 'Bench lab checks and sign off',
    store: 'Into the storage tank',
    fill: 'Semi automatic drum filling',
    cip: 'Hot rinse of vat and lines'
  }
};

const READINGS = {
  1: {
    title: 'Readings taken by hand',
    codes: false,
    names: {
      WT101: 'Seaweed in crates', CT102: 'Rinse water salt', WT303: 'Chopped seaweed in tub', WT401: 'Brew IBC', TT402: 'Brew temperature',
      AT405: 'Brew pH', M406: 'Daily stir', FT502: 'Drain pump', M505: 'Spent seaweed', LT701: 'Brew IBC level', LT801: 'Product IBC', WT901: 'IBCs filled'
    }
  },
  2: {
    title: 'Data logger readings',
    codes: false,
    names: { WT101: 'Weighed tub', WT303: 'Ground seaweed', WT401: 'Vat', TT402: 'Vat temperature', AT405: 'Vat pH (sampled)', FT502: 'Press feed', M505: 'Press cake', LT701: 'Check tank', LT801: 'Storage tank' }
  }
};

// ---------------------------------------------------------------------------
// Controls per level
// ---------------------------------------------------------------------------
const CONTROL_L1 = {
  pick: 'No PLC and nothing to control. A thermometer, a pH meter and a paper or phone batch sheet.',
  why: [
    'With no heat the brew just sits in its IBC for a week, so there is nothing to switch on or off.',
    'A cheap WiFi temperature logger (for example an Inkbird or ThermoPro) records the shed temperature, because a cold week steeps slower than a mild one.',
    'The batch sheet is your first quality record for the CE mark file: date, harvester, weights, KOH, daily pH, solids and who did it.'
  ],
  alternative: 'A smart plug and timer on a small IBC mixer if you want the daily stir done for you.',
  architecture: [
    { tier: 'Phone', items: ['WiFi temperature logger app', 'Photos of each batch sheet in a shared folder'] },
    { tier: 'Shed', items: ['Thermometer and pH meter', 'Ordinary RCD protected sockets for the shredder and pump'] }
  ],
  philosophy: [
    'Lid on every IBC so rain, dirt and flies stay out.',
    'KOH is always added to water, never water to KOH, with face shield and gloves on.',
    'Check pH each day: a falling pH or a sour smell means the brew has started to ferment.',
    'Every batch gets a number and a sheet.'
  ]
};

const IO_L1 = [
  ['', 'Brew and shed temperature', 'Manual', 'Thermometer or WiFi logger', 'react'],
  ['', 'Daily pH during the steep', 'Manual', 'Handheld pH meter', 'react'],
  ['', 'Seaweed weight', 'Manual', 'Platform scale', 'intake'],
  ['', 'KOH weight', 'Manual', 'Kitchen scale', 'react'],
  ['', 'pH', 'Manual', 'Handheld pH meter', 'stabilise'],
  ['', 'Solids', 'Manual', 'Brix refractometer', 'stabilise'],
  ['', 'Drum fill weight', 'Manual', 'Bench scale', 'fill']
];

const CONTROL_L2 = {
  pick: 'A small controller on the vat: Siemens LOGO! 8 or an Eurotherm temperature controller, with a data logger and a phone alarm.',
  why: [
    'The vat needs only a few signals: temperature, agitator, boiler and a high level alarm. A LOGO! or a single loop controller does that for a few hundred euro.',
    'The data logger gives every batch a temperature record for the CE mark file without typing.',
    'Picking Siemens now means the same people can help when you move to an S7-1500 at level 3.'
  ],
  alternative: 'Eaton easyE4 or a Crouzet relay work just as well at this size.',
  architecture: [
    { tier: 'Phone and laptop', items: ['LOGO! Web server or a cloud logger for live temperature', 'Text alarm on high temperature or boiler fault'] },
    { tier: 'Panel', items: ['LOGO! 8 with an analogue expansion module', 'Contactors for agitator, pumps and boiler', 'Emergency stop circuit'] }
  ],
  philosophy: [
    'The controller runs heat, hold and agitator; you start each step with a button.',
    'Boiler cuts out on high jacket temperature or low vat level.',
    'Weights, KOH and lab results go on a batch record in a spreadsheet.'
  ]
};

const IO_L2 = [
  ['TT1', 'Vat temperature', 'AI', 'PT100 probe', 'react'],
  ['TT2', 'Jacket temperature', 'AI', 'PT100 probe', 'react'],
  ['LSH1', 'Vat high level', 'DI', 'Float switch', 'react'],
  ['M1', 'Agitator', 'DO', 'Motor starter', 'react'],
  ['B1', 'Boiler on and fault', 'DO, DI', 'Boiler controller', 'react'],
  ['XV1', 'Steam or hot water valve', 'DO', 'Solenoid valve', 'react'],
  ['M2', 'Wet grinder', 'DO', 'Motor starter', 'cut'],
  ['P1', 'Slurry pump', 'DO', 'Motor starter', 'separate'],
  ['M3', 'Press', 'DO', 'Motor starter', 'separate'],
  ['ES1', 'Emergency stops', 'DI', 'Safety relay', 'utilities'],
  ['', 'Seaweed and drum weights', 'Manual', 'Platform scale', 'intake'],
  ['', 'pH and solids', 'Manual', 'Bench lab', 'stabilise']
];

const CONTROL_L4 = {
  ...CONTROL_CHOICE,
  pick: 'Same Siemens S7-1500F and Ignition system as level 3, extended with more remote IO for the second reactor, the evaporator and the packing line.',
  why: [
    ...CONTROL_CHOICE.why,
    'The evaporator and the palletiser come with their own PLCs; they plug into the same PROFINET network and SCADA.'
  ]
};

const IO_L4 = [
  ...IO_LIST,
  ['WT411', 'Reactor 2 weight', 'AI', 'Load cells, SIWAREX', 'react'],
  ['TT412', 'Reactor 2 temperature', 'AI', 'iTHERM', 'react'],
  ['TCV413', 'Reactor 2 steam valve', 'AO', 'Spirax Sarco', 'react'],
  ['M414', 'Reactor 2 agitator', 'AO', 'SINAMICS G120', 'react'],
  ['SC605', 'Evaporator status, feed and concentrate solids', 'Bus', 'Evaporator PLC on PROFINET', 'cool'],
  ['DT606', 'Concentrate density', 'AI', 'Anton Paar L Dens', 'cool'],
  ['SC905', 'Palletiser and wrapper status', 'Bus', 'Robot cell PLC', 'fill']
];

const CONTROL_L5 = {
  pick: 'A plant wide distributed control system: Siemens PCS 7 or S7-1500 with redundant CPUs, Ignition or Siemens WinCC as SCADA, plus an MES for batch records, OEE and traceability.',
  why: [
    'Around the clock running needs redundant controllers and a historian that never loses data.',
    'An MES ties every litre back to the harvester, bay and day, which big buyers and export markets ask for.',
    'Energy management on the boiler, evaporator and dryer, which are the biggest running costs.'
  ],
  alternative: 'Rockwell PlantPAx with FactoryTalk is the main alternative.',
  architecture: [
    { tier: 'Business', items: ['ERP (for example Microsoft Dynamics or SAP Business One)', 'MES for batches, quality and traceability'] },
    { tier: 'Plant', items: ['Redundant SCADA servers and historian', 'Control room with large screens', 'Engineering station'] },
    { tier: 'Control', items: ['Redundant PCS 7 or S7-1500R/H controllers', 'Package PLCs for evaporator, dryer, packing lines'] },
    { tier: 'Field', items: ['Remote IO in each area', 'PROFINET ring and fibre between buildings', 'Smart instruments with diagnostics'] }
  ],
  philosophy: [
    'Plant runs 24 hours with a small crew per shift watching from the control room.',
    'Recipes and release are electronic; batch records are kept for the CE mark and organic audits.',
    'Maintenance is planned from machine data.'
  ]
};

const CONTROL_L6 = {
  ...CONTROL_L5,
  pick: 'Each plant runs the level 5 system; a group data platform pulls every plant into one view so one team can compare yields, energy and quality across sites.',
  architecture: [
    { tier: 'Group', items: ['Central data platform and dashboards', 'Group ERP and quality system', 'Remote support centre'] },
    ...CONTROL_L5.architecture
  ]
};

const IO_SUMMARY = {
  5: 'A plant this size has about 800 to 1,200 IO points and 5,000 to 10,000 SCADA tags. The level 4 list below repeats for each line, plus the dryer, clarifier and warehouse.',
  6: 'About 1,000 IO points a plant across five plants. The level 4 list below repeats for each line in each plant.'
};

// ---------------------------------------------------------------------------
// Sheds per level, drawn to scale (metres)
// ---------------------------------------------------------------------------
const SHED_L1 = {
  length: 10,
  width: 7,
  eaves: 4.5,
  why: [
    'A farm or yard shed with a concrete floor, a floor drain, ordinary power and a tap is enough.',
    'Keep it out of frost: below about 5 °C the steep almost stops.',
    'Keep the wet rinse area by the door and the clean filling table at the back.',
    'Store KOH in its own bunded cabinet, away from anything acidic.',
    'Head room of about 4.5 m lets the hoist lift the brew bag clear of the IBC.'
  ],
  zones: [
    { id: 'a', name: 'Rinse and chop (wet)', x: 0, y: 0, w: 4, h: 7, kind: 'wet' },
    { id: 'b', name: 'Brewing', x: 4, y: 0, w: 3.5, h: 7, kind: 'process' },
    { id: 'c', name: 'Store and fill', x: 7.5, y: 0, w: 2.5, h: 7, kind: 'fill' }
  ],
  equipment: [
    { stage: 'intake', label: 'Scale', x: 0.5, y: 0.5, w: 1.2, h: 1.2 },
    { stage: 'wash', label: 'Rinse stand', x: 0.5, y: 2.3, w: 2.2, h: 1.4 },
    { stage: 'cut', label: 'Shredder', x: 0.6, y: 4.4, w: 1.2, h: 1 },
    { stage: 'cut', label: 'Tub', x: 2.1, y: 4.4, w: 1.2, h: 1 },
    { stage: 'react', label: 'Steep IBC', x: 4.5, y: 0.8, w: 1.2, h: 1 },
    { stage: 'react', label: 'Steep IBC 2', x: 4.5, y: 2.4, w: 1.2, h: 1, phase2: true },
    { stage: 'separate', label: 'Hoist beam', x: 4.2, y: 0.4, w: 2.8, h: 0.25 },
    { stage: 'separate', label: 'Bag filter', x: 6.1, y: 0.9, w: 0.8, h: 0.8 },
    { stage: 'react', label: 'KOH cabinet', x: 4.6, y: 5.6, w: 1.4, h: 0.8 },
    { stage: 'store', label: 'Product IBC', x: 8.1, y: 0.6, w: 1.2, h: 1 },
    { stage: 'store', label: 'Product IBC', x: 8.1, y: 1.9, w: 1.2, h: 1 },
    { stage: 'fill', label: 'Fill table', x: 7.9, y: 3.5, w: 1.8, h: 1 },
    { stage: 'fill', label: 'Drums', x: 7.9, y: 5, w: 1.8, h: 1.6 }
  ],
  doors: [{ label: 'Door 3 m', x: 0, y: 2, len: 3, side: 'west' }],
  site: 'Your own yard or farm is enough.',
  yard: ['Hard standing for a trailer of seaweed.', 'Compost bay or a trailer for the spent seaweed.']
};

const SHED_L2 = {
  length: 18,
  width: 12,
  eaves: 6,
  why: [
    'A small industrial unit or a big farm shed, about 200 m².',
    'Wet end by the roller door, vat and press in the middle, a clean filling and store area at the back.',
    'A small boiler room and a lab corner with a sink.',
    'Bund under the vat, press and tanks.'
  ],
  zones: [
    { id: 'a', name: 'Intake and wash (wet)', x: 0, y: 0, w: 6, h: 12, kind: 'wet' },
    { id: 'b', name: 'Extraction', x: 6, y: 0, w: 6, h: 8, kind: 'process' },
    { id: 'c', name: 'Store and fill', x: 12, y: 0, w: 6, h: 12, kind: 'fill' },
    { id: 'd', name: 'Boiler', x: 6, y: 8, w: 3, h: 4, kind: 'util' },
    { id: 'e', name: 'Lab and office', x: 9, y: 8, w: 3, h: 4, kind: 'office' }
  ],
  equipment: [
    { stage: 'intake', label: 'Weighed tub', x: 0.8, y: 1, w: 2.4, h: 2 },
    { stage: 'wash', label: 'Wash tub', x: 0.8, y: 4, w: 2.4, h: 2 },
    { stage: 'cut', label: 'Wet grinder', x: 3.8, y: 4.2, w: 1.6, h: 1.4 },
    { stage: 'react', label: '3 m³ vat', cx: 8.5, cy: 3, r: 1.2 },
    { stage: 'separate', label: 'Press', x: 7, y: 5.4, w: 2.6, h: 1.2 },
    { stage: 'separate', label: 'Filters', x: 10, y: 5.4, w: 1.2, h: 1.2 },
    { stage: 'cool', label: 'Plate HX', x: 10.2, y: 1.6, w: 1, h: 1 },
    { stage: 'utilities', label: 'Boiler', x: 6.4, y: 8.6, w: 2, h: 1.6 },
    { stage: 'stabilise', label: 'Lab bench', x: 9.4, y: 10.2, w: 2.2, h: 1 },
    { stage: 'store', label: 'Tank', cx: 14, cy: 2, r: 1.1 },
    { stage: 'store', label: 'IBCs', x: 15.6, y: 1.2, w: 2, h: 1.6 },
    { stage: 'fill', label: 'Drum filler', x: 13, y: 5, w: 2.6, h: 1.4 },
    { stage: 'fill', label: 'Pallets', x: 12.8, y: 8, w: 4.6, h: 3.4 }
  ],
  doors: [
    { label: 'Roller door 4 m', x: 0, y: 7, len: 4, side: 'west' },
    { label: 'Loading 3 m', x: 13.5, y: 12, len: 3, side: 'south' }
  ],
  yard: ['Turning room for a tractor and trailer.', 'Skip for press cake.', 'LPG tank if you heat with gas.'],
  site: 'About 0.1 ha including the yard.'
};

const SHED_L4 = {
  ...SHED,
  length: 50,
  width: 30,
  eaves: 10,
  why: [
    'The level 3 building with a 14 m extension east for the second reactor, evaporator and a bigger packing hall, and 10 m deep more warehouse.',
    ...SHED.why.slice(1, 4)
  ],
  zones: [
    ...SHED.zones.filter((z) => z.id !== 'z-free'),
    { id: 'z-evap', name: 'Evaporator', x: 13.5, y: 6.5, w: 9, h: 4, kind: 'process' },
    { id: 'z-ext', name: 'Extension: second reactor line and tanks', x: 36, y: 0, w: 14, h: 17, kind: 'process' },
    { id: 'z-wh', name: 'Packing hall and warehouse', x: 0, y: 20, w: 50, h: 10, kind: 'fill' }
  ],
  equipment: [
    ...SHED.equipment,
    { stage: 'store', label: 'Tank D', cx: 40, cy: 13, r: 1.6 },
    { stage: 'store', label: 'Tank E', cx: 44, cy: 13, r: 1.6 },
    { stage: 'separate', label: 'Decanter 2', x: 38, y: 6, w: 5, h: 1.6 },
    { stage: 'fill', label: 'Automatic drum line', x: 8, y: 22, w: 18, h: 2 },
    { stage: 'fill', label: 'Robot palletiser', x: 27, y: 21.5, w: 4, h: 4 },
    { stage: 'fill', label: 'Racking', x: 33, y: 21, w: 16, h: 8 }
  ],
  doors: [
    { label: 'Intake door 5 m', x: 0, y: 1.5, len: 5, side: 'west' },
    { label: 'Loading docks', x: 34, y: 30, len: 8, side: 'south' }
  ],
  site: 'About 1 ha including yard, lorry turning and parking.'
};

const SHED_L5 = {
  length: 90,
  width: 45,
  eaves: 14,
  why: [
    'A purpose built plant of about 4,000 m² on 2 to 3 ha near a port, with room to double.',
    'Raw material reception on one side, finished goods dispatch on the other, so dirty and clean traffic never cross.',
    'Boiler house, effluent treatment and the residue dryer in their own buildings.',
    'Block plan only; the detailed layout comes from the design engineers.'
  ],
  zones: [
    { id: 'r', name: 'Reception bunker and weighbridge', x: 0, y: 0, w: 14, h: 20, kind: 'wet' },
    { id: 'w', name: 'Wash and size reduction', x: 14, y: 0, w: 18, h: 20, kind: 'wet' },
    { id: 'x', name: 'Reactor hall', x: 32, y: 0, w: 22, h: 20, kind: 'process' },
    { id: 's', name: 'Separation and evaporation', x: 54, y: 0, w: 20, h: 20, kind: 'process' },
    { id: 'd', name: 'Spray dryer tower', x: 74, y: 0, w: 16, h: 20, kind: 'process' },
    { id: 't', name: 'Tank farm', x: 54, y: 20, w: 20, h: 12, kind: 'tanks' },
    { id: 'p', name: 'Packing hall and warehouse', x: 14, y: 20, w: 40, h: 25, kind: 'fill' },
    { id: 'u', name: 'Boiler house and utilities', x: 0, y: 20, w: 14, h: 12, kind: 'util' },
    { id: 'o', name: 'Offices, QC lab, control room', x: 0, y: 32, w: 14, h: 13, kind: 'office' },
    { id: 'y', name: 'Residue dryer and pellet line', x: 74, y: 20, w: 16, h: 25, kind: 'process' },
    { id: 'e', name: 'Effluent treatment', x: 54, y: 32, w: 20, h: 13, kind: 'spare' }
  ],
  equipment: [],
  doors: [
    { label: 'Lorry reception', x: 0, y: 4, len: 10, side: 'west' },
    { label: 'Dispatch docks', x: 24, y: 45, len: 20, side: 'south' }
  ],
  yard: ['Weighbridge and lorry park.', 'Seaweed reception apron.', 'Container loading for export.', 'Biomass or gas supply for the boiler.', 'Staff parking for 40 cars.'],
  site: 'About 2 to 3 ha near a port.'
};

const SHED_L6 = {
  ...SHED_L5,
  why: [
    'Five plants like the level 5 plan, one in each seaweed region, each sized to its local supply.',
    'Candidate regions: west of Ireland, Outer Hebrides, mid Norway, Iceland and Atlantic Canada. Acadian already runs plants in Canada, Ireland and Scotland [11].',
    'A group head office and R&D centre, which can sit at the first Irish plant.',
    'Block plan below is one plant.'
  ],
  site: 'About 2 to 3 ha for each of the five plants.'
};

// ---------------------------------------------------------------------------
// Utilities, staff and residue notes per level
// ---------------------------------------------------------------------------
const UTILITIES_L1 = [
  { name: 'Electricity', detail: (m) => `Ordinary sockets for the shredder, stirrer and pump. About ${fmt(m.batch.elecKWhBatch, 1)} kWh a batch, a few euro.` },
  { name: 'Heat', detail: (m, v) => `None. The brew steeps at shed temperature, about ${v.tempC} °C. Keep the shed out of frost; a warmer shed steeps faster.` },
  { name: 'Water', detail: (m) => `About ${fmt(m.batch.washWaterM3 + m.batch.processWaterM3, 1)} m³ a batch from the mains or a well.` },
  { name: 'Effluent', detail: () => 'Rinse water to a soakaway or farm slurry system with the local council happy with it; no KOH goes down the drain.' },
  { name: 'Chemicals', detail: (m) => `About ${fmt(m.batch.koh)} kg KOH a batch, bought in 25 kg bags of flake or 50% solution, stored in a locked bunded cabinet.` }
];

const UTILITIES_L2 = [
  { name: 'Electricity', detail: (m) => `Three phase supply of about 60 kVA if the boiler is electric, 25 kVA with LPG. About ${fmt(m.batch.elecKWhBatch)} kWh a batch.` },
  { name: 'Heat', detail: (m, v) => `${HEAT_SOURCES[v.heatSource].name}, ${v.boilerKW} kW, heating the vat jacket. About ${fmt(m.batch.heatKWh)} kWh a batch, about ${fmt(m.batch.heatH, 1)} hours to temperature.` },
  { name: 'Water', detail: (m) => `About ${fmt(m.batch.washWaterM3 + m.batch.cipWaterM3 + m.batch.processWaterM3, 1)} m³ a batch.` },
  { name: 'Compressed air', detail: () => 'A small 2 kW compressor for the filler and valves.' },
  { name: 'Effluent', detail: (m) => `About ${fmt(m.batch.effluentM3, 1)} m³ a batch through a sand trap to sewer under a trade effluent licence.` },
  { name: 'Chemicals', detail: (m) => `About ${fmt(m.batch.koh)} kg KOH a batch as 50% solution in a bunded IBC.` }
];

const UTILITIES_BIG = (plants) => [
  ...UTILITIES,
  { name: 'Gas or biomass', detail: () => `A steam boiler house of about 3 to 5 MW for reactors, evaporator and dryers${plants > 1 ? ' at each plant' : ''}. Mains gas, biomass or a renewable heat contract.` },
  { name: 'Effluent treatment', detail: () => 'Own treatment plant: screening, balancing, pH correction and dissolved air flotation before discharge under an EPA licence.' }
];

const STAFF_L1 = [
  { role: 'Fechín and your brother', fte: 0, does: 'Everything: buying seaweed, brewing, filling, selling and the paperwork. One long brew day a week to empty, refill and fill drums, plus 10 minutes a day stirring and checking pH.' }
];

const STAFF_L2 = [
  { role: 'Production operator', fte: 1, does: 'Runs intake, vat, press and filling on production days; cleans and stocks on the others.' },
  { role: 'Part time helper or lab', fte: 0.5, does: 'Lab checks, labels and dispatch.' },
  { role: 'Owners', fte: 0, does: 'Sales, buying and books.' }
];

const STAFF_L4 = [
  { role: 'Shift leaders', fte: 2, does: 'Run the plant from SCADA, one per shift.' },
  { role: 'Operators', fte: 3, does: 'Intake, filling, warehouse and cleaning.' },
  { role: 'Quality and lab', fte: 1, does: 'Batch release and records.' },
  { role: 'Maintenance technician', fte: 1, does: 'Mechanical and electrical upkeep.' },
  { role: 'Logistics and admin', fte: 1, does: 'Orders, dispatch and export paperwork.' }
];

const STAFF_L5 = [
  { role: 'Plant manager and team leads', fte: 4, does: 'Production, quality, maintenance and logistics.' },
  { role: 'Control room and process operators', fte: 10, does: 'Three shifts around the clock.' },
  { role: 'Packing and warehouse', fte: 8, does: 'Lines, forklifts and dispatch.' },
  { role: 'Quality, lab and R&D', fte: 4, does: 'Testing, release, trials and new products.' },
  { role: 'Maintenance and engineering', fte: 4, does: 'Planned maintenance and projects.' },
  { role: 'Seaweed buying and harvester liaison', fte: 2, does: 'Contracts, quality at the shore, sustainability records.' }
];

const STAFF_L6 = [
  { role: 'Five plants of about 32 people each', fte: 160, does: 'As level 5.' },
  { role: 'Seaweed farms and harvesting teams', fte: 40, does: 'Own cultivation and harvest supply.' },
  { role: 'Group sales, marketing and agronomy', fte: 30, does: 'Distributors and key accounts in each market.' },
  { role: 'R&D, regulatory and quality', fte: 12, does: 'New extracts, field trials, registrations country by country.' },
  { role: 'Finance, HR and leadership', fte: 8, does: 'Group management.' }
];

const RESIDUE_NOTE = {
  1: 'At this size the spent seaweed from the bag goes straight onto a compost heap or a local farm. No kit needed.',
  2: 'Press cake goes to a skip for compost or land spreading.',
  3: 'Decanter cake goes to compost or a local farm; drying is not worth it yet.',
  4: 'Enough cake to talk to a composter or contract dryer about a steady supply.',
  5: 'Big enough to dry and pellet on site as a second product line.',
  6: 'Each plant runs its own residue line; pellets and feed meal become a real business.'
};

const RESIDUE_BEST = {
  1: ['Seaweed soil conditioner or compost', 'Land spreading on local farms'],
  2: ['Seaweed soil conditioner or compost', 'Land spreading on local farms'],
  3: ['Seaweed soil conditioner or compost', 'Land spreading on local farms'],
  4: ['Seaweed soil conditioner or compost', 'Second extraction'],
  5: ['Dried seaweed pellet fertiliser', 'Animal feed meal'],
  6: ['Dried seaweed pellet fertiliser', 'Animal feed meal']
};

// ---------------------------------------------------------------------------
// Build cost lines for levels that do not use the level 3 line by line list
// ---------------------------------------------------------------------------
const CAPEX_LINES = {
  1: [
    { group: 'Brewing', name: 'Four food grade 1,000 L IBCs (two steeping, two for product) with lids', low: 500, high: 1200 },
    { group: 'Brewing', name: 'Two custom 200 µm brewing bags with lifting loops', low: 300, high: 800 },
    { group: 'Brewing', name: 'Paddle on a heavy drill for the daily stir', low: 150, high: 400 },
    { group: 'Handling', name: 'Garden shredder or used vegetable chopper', low: 400, high: 2000 },
    { group: 'Handling', name: 'Chain hoist and beam or gantry', low: 500, high: 1500 },
    { group: 'Handling', name: 'Platform scale, crates, tubs and pallet truck', low: 700, high: 1500 },
    { group: 'Separation', name: 'Drain pump and duplex bag filter', low: 500, high: 1500 },
    { group: 'Quality', name: 'pH meter, refractometer and sample bottles', low: 300, high: 800 },
    { group: 'Safety', name: 'KOH cabinet, spill kit, face shields, gloves, eye wash', low: 400, high: 900 },
    { group: 'Shed', name: 'Sockets, drain and washdown in an existing shed', low: 650, high: 2500 }
  ],
  2: [
    { group: 'Extraction', name: 'Used 3 m³ jacketed stainless vat with agitator', low: 12000, high: 35000 },
    { group: 'Extraction', name: 'Boiler (LPG or electric) 40 to 60 kW with pipework', low: 8000, high: 20000 },
    { group: 'Intake and wash', name: 'Weighed tipping tub, wash tub, platform scale', low: 6000, high: 15000 },
    { group: 'Size reduction', name: 'Small wet grinder', low: 4000, high: 12000 },
    { group: 'Separation', name: 'Small screw press or bag press, pump, bag filters', low: 8000, high: 25000 },
    { group: 'Cooling and storage', name: 'Plate heat exchanger, used stainless tank, IBCs', low: 5000, high: 12000 },
    { group: 'Filling', name: 'Semi automatic gravimetric drum filler and label printer', low: 5000, high: 12000 },
    { group: 'Controls', name: 'LOGO! or controller panel, logger, wiring', low: 3000, high: 7000 },
    { group: 'Building', name: 'Floor drains, bunds, three phase supply, lab bench', low: 7000, high: 12000 },
    { group: 'Quality', name: 'Bench lab kit', low: 2000, high: 5000 }
  ]
};

export function levelCapex(v, usedDecanter, growthLevel) {
  if (v.level === 3 || v.level === 4 || !growthLevel) return capexTotals(v, usedDecanter);
  const own = CAPEX_LINES[v.level];
  if (own) {
    const sub = own.reduce((a, l) => [a[0] + l.low, a[1] + l.high], [0, 0]);
    // Scale so the lines add up to the level range shown on the ladder
    const fl = growthLevel.capex[0] / sub[0];
    const fh = growthLevel.capex[1] / sub[1];
    const lines = own.map((l) => ({ ...l, low: l.low * fl, high: l.high * fh }));
    return { lines, sub: growthLevel.capex, engineering: [0, 0], contingency: [0, 0], total: growthLevel.capex, byLevel: true };
  }
  return capexTotals(v, usedDecanter);
}

// ---------------------------------------------------------------------------
// Why this process, per level
// ---------------------------------------------------------------------------
const WHY = {
  1: [
    'The simplest way to make real product: no heat, no boiler, no controls. Chopped seaweed steeps cold in an IBC with a brewing bag, and everything comes out in one lift.',
    'Making seaweed extract without heat is proven: Kelpak is made without heat or chemical digestion [22], BioAtlantis extracts fresh Irish Ascophyllum without cooking [23] and gardeners steep seaweed in water for 2 to 4 weeks [24].',
    'The trade off is time and strength: about a week a batch instead of hours, and a weaker extract of about 4% solids against 8% from the hot recipe (estimate). Sell it as ready to use strength, or at a higher dose rate.',
    'Use the batch sheets and samples from this level to prove the product on turf and to set the real yield before spending on heat and kit at level 2.'
  ],
  2: [
    'A used dairy vat gives you heating, stirring and hygiene for a fraction of the price of a new reactor, and runs the full alkaline recipe at about 85 °C [1] [6].',
    'A press instead of a decanter keeps the cost down; it is slower and the cake is wetter, which is fine at this size.',
    'A small controller logs every batch so the CE mark file builds itself.'
  ],
  4: [
    'Two reactors and an evaporator make a 15% concentrate, as OGT sells [4], which ships at half the freight per unit of product.',
    'Automatic filling and palletising take the last big hands on job out of the plant.'
  ],
  5: [
    'At this scale seaweed supply, energy and residue matter more than the extraction itself.',
    'A spray dryer turns part of the output into soluble powder for export, and the residue line makes a second product.'
  ],
  6: [
    'Plants near each seaweed coast keep fresh seaweed hauls short and spread supply risk.',
    'One brand, one recipe book and one quality system across every plant.'
  ]
};

// ---------------------------------------------------------------------------
// The merged view the page uses
// ---------------------------------------------------------------------------
export function levelView(level) {
  const base = {
    stages: STAGES,
    stepNames: {},
    readings: { title: 'SCADA tags', codes: true },
    control: CONTROL_CHOICE,
    io: IO_LIST,
    ioSummary: '',
    shed: SHED,
    shedIsBase: true,
    utilities: UTILITIES,
    staff: STAFF,
    residueNote: RESIDUE_NOTE[level] || '',
    residueBest: RESIDUE_BEST[level] || [],
    residue: RESIDUE,
    why: null
  };
  switch (level) {
    case 1:
      return { ...base, stages: mergeStages(STAGES_L1), stepNames: STEP_NAMES[1], readings: READINGS[1], control: CONTROL_L1, io: IO_L1, shed: SHED_L1, shedIsBase: false, utilities: UTILITIES_L1, staff: STAFF_L1, why: WHY[1] };
    case 2:
      return { ...base, stages: mergeStages(STAGES_L2), stepNames: STEP_NAMES[2], readings: READINGS[2], control: CONTROL_L2, io: IO_L2, shed: SHED_L2, shedIsBase: false, utilities: UTILITIES_L2, staff: STAFF_L2, why: WHY[2] };
    case 4:
      return { ...base, stages: mergeStages(STAGES_L4), control: CONTROL_L4, io: IO_L4, shed: SHED_L4, shedIsBase: false, staff: STAFF_L4, why: WHY[4] };
    case 5:
      return { ...base, stages: mergeStages(STAGES_L5), control: CONTROL_L5, io: IO_L4, ioSummary: IO_SUMMARY[5], shed: SHED_L5, shedIsBase: false, utilities: UTILITIES_BIG(1), staff: STAFF_L5, why: WHY[5] };
    case 6:
      return { ...base, stages: mergeStages(STAGES_L6), control: CONTROL_L6, io: IO_L4, ioSummary: IO_SUMMARY[6], shed: SHED_L6, shedIsBase: false, utilities: UTILITIES_BIG(5), staff: STAFF_L6, why: WHY[6] };
    default:
      return base;
  }
}
