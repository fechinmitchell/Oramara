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
    title: 'Find your ground',
    text: 'Type the name of your club or course. We find it on the satellite map and mark out the playing surface.'
  },
  {
    title: 'See its health',
    text: 'Every part of the turf is scored from strong to stressed and shown as a colour map with a score out of 100.'
  },
  {
    title: 'Act on it',
    text: 'Problem areas are marked with likely causes and simple actions your grounds team can take this week.'
  }
];

// "pro: true" features show a Pro tag on the home page
export const FF_FEATURES = [
  { title: 'Health score', text: 'One number out of 100 for the whole surface, easy to share with your committee.' },
  { title: 'Colour health map', text: 'Strong, moderate and stressed turf marked across every metre of the pitch or course.' },
  { title: 'Problem zones', text: 'Weak areas found for you, with what usually causes them and what usually helps.' },
  { title: 'History and trends', text: 'Month by month maps so you can see if the turf is getting better or worse.', pro: true },
  { title: 'Stress alerts', text: 'A heads up when part of your surface starts to fall behind the rest.', pro: true },
  { title: 'Printable reports', text: 'Clean PDF reports for committee meetings, sponsors and grant applications.', pro: true }
];

export const FF_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    per: 'forever',
    blurb: 'For one club or course that wants to see its turf.',
    features: ['One pitch or course', 'Health score out of 100', 'Colour health map', 'Problem zones with simple actions'],
    cta: 'Start free'
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 39,
    per: 'a month',
    blurb: 'For grounds teams who look after their turf all season.',
    features: ['Up to 5 pitches or holes', 'Fresh map every month', 'History and trends', 'Stress alerts', 'Printable PDF reports'],
    cta: 'Start free, upgrade any time',
    featured: true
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
    a: 'The map measures how green and even the turf looks from above on the day the image was taken. It shows you where to look and what usually helps. It is a guide for your grounds team, not a diagnosis.'
  },
  {
    q: 'Does it work for golf courses?',
    a: 'Yes. Greens, tees and fairways can all be mapped. The Club and Course plan covers a full course.'
  },
  {
    q: 'Who is behind FieldFalcon?',
    a: 'FieldFalcon is made in Connemara by Oramara, the Irish seaweed turf company. When your turf needs help, Oramara Turf Biostimulant is there, but you never have to buy anything to use FieldFalcon.'
  }
];
