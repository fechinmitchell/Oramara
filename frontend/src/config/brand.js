// oramara/frontend/src/config/brand.js
import { SUBSCRIPTION_FROM } from './products.js';

// Change the brand here and it updates across the whole site, admin and reports.

export const BRAND = {
  name: 'Oramara',
  irish: 'Ór na Mara',
  meaning: 'gold of the sea',
  tagline: 'Irish seaweed, made simple',
  product: 'Oramara Seaweed Biostimulant', // the product's full name: a liquid. Never call it a spray, a powder or a fertiliser
  domain: 'oramara.ie',
  email: 'hello@oramara.ie',
  phone: '',
  region: 'Connemara, Ireland'
};

// The satellite pitch analysis and reports have their own name, made by Oramara.
// Oramara is the seaweed brand; FieldFalcon is the tech. Change the name here and it updates everywhere.
export const TECH = {
  name: 'FieldFalcon',
  byline: 'by Oramara',
  tagline: 'Your pitch from above'
};

// Subscription and FieldFalcon prices in euro. Placeholders until the first meetings confirm them.
// Drum prices and the season plans live in config/products.js
export const PRICING = {
  subscriptionFrom: SUBSCRIPTION_FROM, // the smallest monthly season plan, worked out from the drum prices
  fieldFalcon: 199, // a year of FieldFalcon on its own: all 12 months of analysis and the care plan
  fullYear: 199 // same as fieldFalcon, kept for the portal and share emails
};
