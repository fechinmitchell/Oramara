// oramara/frontend/src/config/fieldfalcon.js
// Words, plans and prices for the FieldFalcon website. Prices are placeholders until the first customers confirm them.

export const FF = {
  name: 'FieldFalcon',
  byline: 'by Oramara',
  tagline: 'Know your turf from above',
  email: 'hello@oramara.ie'
};

export const FF_SPORTS = ['GAA', 'Soccer', 'Rugby', 'Golf'];

export const FF_STEPS = [
  {
    title: 'Draw your ground',
    text: 'Find your club on the map and tap the four corners of the pitch. The goalmouths are marked out for you.'
  },
  {
    title: 'See where it is weak',
    text: 'Goalmouths, centre and sidelines are checked against the rest of your own pitch, so you see what is falling behind.'
  },
  {
    title: 'Get this week\'s jobs',
    text: 'Up to three plain jobs, like forking a goalmouth or moving warm ups, picked for the time of year and the rain near you.'
  }
];

// What the free map gives a club, shown on the home page
export const FF_FEATURES = [
  { title: 'Jobs for this week', text: 'Plain jobs for named parts of the pitch, so whoever is minding it knows where to start.' },
  { title: 'Goalmouths checked', text: 'Each goalmouth scored on its own and set against the pitch as a whole.' },
  { title: 'Weak spots on the map', text: 'Areas falling behind the rest are lettered on the map. Tap one to go straight to it.' },
  { title: 'Rain near you', text: 'How much rain fell near your ground, and what that means for the surface.' },
  { title: 'Turf health score', text: 'One number out of 100 for the whole surface, easy to share with the committee.' },
  { title: 'Close up photo check', text: 'A sharp aerial photo picks out brown, bare and pale patches the satellite can miss.' }
];

export const FF_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    per: 'forever',
    blurb: 'For one club or course that wants to see its turf.',
    features: ['One pitch or course', 'Jobs for this week', 'Goalmouths and weak spots on the map', 'Turf health score out of 100'],
    cta: 'Start free'
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 39,
    per: 'a month',
    blurb: 'For grounds teams who look after their turf all season.',
    features: ['Up to 5 pitches or holes', 'Fresh map every month', 'History and trends', 'Stress alerts', 'Printable PDF reports'],
    cta: 'Start free, upgrade any time'
  },
  {
    id: 'club',
    name: 'Club and Course',
    price: 99,
    per: 'a month',
    blurb: 'For big clubs, golf courses and county boards with many sites.',
    features: ['Unlimited pitches and holes', 'Team logins for your grounds staff', 'Reports ready for sponsors', 'API access', 'Priority support'],
    cta: 'Talk to us'
  }
];

export const FF_FAQ = [
  {
    q: 'Is the free plan really free?',
    a: 'Yes. One pitch or course, your health score and colour map, with no card needed. You only pay if you want more sites, monthly history and alerts.'
  },
  {
    q: 'Does anyone need to visit our ground?',
    a: 'No. FieldFalcon works from aerial and satellite imagery, so there is nothing to install and nobody needs to call out.'
  },
  {
    q: 'How accurate is it?',
    a: 'The map measures how green and even the turf looks from above. Each satellite square is 10 metres across and cloudy months are skipped. It shows you where to look and what usually helps, but it cannot tell you why an area is weak. Walk it and check. It is a guide for your grounds team, not a diagnosis.'
  },
  {
    q: 'Does it work for golf courses?',
    a: 'Yes. Fairways and the course as a whole come through well. Greens are small next to a 10 metre satellite square, so treat their map as a guide and walk them. The Club and Course plan covers a full course.'
  },
  {
    q: 'Who is behind FieldFalcon?',
    a: 'FieldFalcon is made in Connemara by Oramara, the Irish seaweed turf company. When your turf needs help, Oramara Seaweed Biostimulant is there, but you never have to buy anything to use FieldFalcon.'
  }
];
