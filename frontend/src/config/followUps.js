// oramara/frontend/src/config/followUps.js
// Ready written follow up emails for each stage of the lead pipeline.
// Words in {braces} are filled from the lead. Keep copy free of dashes and Oxford commas.

import { BRAND, TECH } from './brand.js';

// The order a lead moves through. Lost sits outside the flow.
export const PIPELINE = ['new', 'contacted', 'meeting', 'trial', 'customer'];

// How each kind of lead talks about its grass and itself
const WORDS = {
  gaa: { turf: 'pitch', place: 'club', season: 'the championship season' },
  soccer: { turf: 'pitch', place: 'club', season: 'the season' },
  rugby: { turf: 'pitch', place: 'club', season: 'the season' },
  golf: { turf: 'greens and fairways', place: 'course', season: 'the playing season' },
  council: { turf: 'pitches', place: 'council', season: 'the busy months' },
  school: { turf: 'pitches', place: 'school', season: 'the school year' },
  farm: { turf: 'grassland', place: 'farm', season: 'the grazing season' },
  other: { turf: 'grass', place: 'team', season: 'the season' }
};

export const FOLLOW_UPS = [
  {
    id: 'intro',
    label: 'First hello',
    stage: 'new',
    moveTo: 'contacted',
    nextAction: 'Follow up if no reply',
    followDays: 5,
    subject: 'A free look at your {turf} from above',
    body: `Hi {first},

I am getting in touch from ${BRAND.name}, a small Irish company in ${BRAND.region}. We make ${BRAND.product}, an organic seaweed liquid that helps grass root deeper and recover faster after heavy use.

We also run ${TECH.name}, which reads satellite images of your {turf} and shows where the grass is strong and where it is under stress. I would be glad to put together a free 3 month report for {name} so you can see it for yourself. There is no cost and nothing to sign.

You can request it here: {reportLink}

Or simply reply to this email and I will set it up for you.

Kind regards
{signoff}`
  },
  {
    id: 'nudge',
    label: 'Gentle nudge',
    stage: 'contacted',
    moveTo: null,
    nextAction: 'Call if still no reply',
    followDays: 7,
    subject: 'Following up on your free {turf} report',
    body: `Hi {first},

Just following up on my last note in case it got buried. The free ${TECH.name} report for {name} is still on offer and takes only a couple of minutes to set up from our side.

It shows which parts of the {turf} are holding up well and which areas could do with some help before {season}.

Would a short call or a visit to the {place} suit you some day in the next week or two?

Kind regards
{signoff}`
  },
  {
    id: 'meeting',
    label: 'Confirm meeting',
    stage: 'meeting',
    moveTo: 'meeting',
    nextAction: 'Meeting',
    followDays: 3,
    subject: 'Looking forward to meeting you at {name}',
    body: `Hi {first},

Thanks for making the time. I will bring along a printed ${TECH.name} report for the {turf} so we can walk through it together and look at the areas that need the most attention.

It will take about half an hour. If anyone else looks after the grass at the {place} they would be very welcome to join us.

If the time no longer suits just reply here and we can move it.

Kind regards
{signoff}`
  },
  {
    id: 'after',
    label: 'After the meeting',
    stage: 'meeting',
    moveTo: null,
    nextAction: 'Check in about the trial',
    followDays: 5,
    subject: 'Thanks for today and a trial for {name}',
    body: `Hi {first},

Thanks again for meeting me. As we talked about, I would be happy to start {name} on a trial of ${BRAND.product}. We will send the Dose Pouches with simple mixing instructions and I will check in after the first couple of applications.

We will run ${TECH.name} on the {turf} during the trial so you can see the change from above as well as on the ground.

Just reply with a good delivery address and I will get it moving.

Kind regards
{signoff}`
  },
  {
    id: 'trial',
    label: 'Trial check in',
    stage: 'trial',
    moveTo: 'trial',
    nextAction: 'Send trial results',
    followDays: 14,
    subject: 'How is the trial going at {name}?',
    body: `Hi {first},

I wanted to check in on how the trial of ${BRAND.product} is going. Have you managed to get the first applications down?

I am keeping an eye on the {turf} with ${TECH.name} and will send you the before and after report once we have a few weeks of images.

If anything is unclear about the mixing or timing just let me know.

Kind regards
{signoff}`
  },
  {
    id: 'trial_end',
    label: 'Trial results',
    stage: 'trial',
    moveTo: null,
    nextAction: 'Agree an order',
    followDays: 5,
    subject: 'Your trial results for {name}',
    body: `Hi {first},

The trial is coming to an end so I have put together the ${TECH.name} results for the {turf}. You can see how the stressed areas have changed since we started.

To keep the progress going through {season} I can put together a full programme for {name} with the right number of Dose Pouches and regular reports from above.

Would you like me to send over the numbers?

Kind regards
{signoff}`
  },
  {
    id: 'customer',
    label: 'Customer check in',
    stage: 'customer',
    moveTo: 'customer',
    nextAction: 'Season check in',
    followDays: 30,
    subject: 'Checking in on the {turf} at {name}',
    body: `Hi {first},

Just checking in to see how the {turf} is holding up and whether you are set for your next applications of ${BRAND.product}.

Your latest ${TECH.name} report is in your portal. If you are running low on Dose Pouches reply here and I will get more out to you this week.

Thanks for being with us.

Kind regards
{signoff}`
  }
];

// The template that fits a lead's stage best
export function suggestedFollowUp(status) {
  return FOLLOW_UPS.find((t) => t.stage === status) || FOLLOW_UPS[0];
}

// Fill the {braces} in a template for one lead
export function fillFollowUp(template, lead, signoff) {
  const words = WORDS[lead.type] || WORDS.other;
  const first = (lead.contact_name || '').trim().split(/\s+/)[0];
  const values = {
    first: first || 'there',
    name: lead.name || `your ${words.place}`,
    turf: words.turf,
    place: words.place,
    season: words.season,
    reportLink: `${typeof window !== 'undefined' ? window.location.origin : 'https://oramara.vercel.app'}/pitches`,
    signoff: signoff || `The ${BRAND.name} team\n${BRAND.email}`
  };
  const fill = (text) => text.replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
  return { subject: fill(template.subject), body: fill(template.body) };
}

// Where a lead sits in the flow, so a template never moves it backwards
export function stageIndex(status) {
  const i = PIPELINE.indexOf(status);
  return i === -1 ? -1 : i;
}
