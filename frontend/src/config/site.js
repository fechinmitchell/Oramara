// oramara/frontend/src/config/site.js
// One codebase, two websites. Oramara (the seaweed brand) and FieldFalcon (the satellite turf app).
// Which one shows is picked in this order:
//   1. ?site=fieldfalcon or ?site=oramara in the address (remembered for the visit, handy for previews)
//   2. VITE_SITE set in the Vercel project ("fieldfalcon" for the FieldFalcon project)
//   3. The web address itself: anything with "fieldfalcon" in it shows FieldFalcon
// Everything else shows Oramara.

const KEY = 'oramara_site';
const SITES = ['oramara', 'fieldfalcon'];

function fromAddress() {
  try {
    const asked = new URLSearchParams(window.location.search).get('site');
    if (asked && SITES.includes(asked)) {
      sessionStorage.setItem(KEY, asked);
      return asked;
    }
    const saved = sessionStorage.getItem(KEY);
    if (saved && SITES.includes(saved)) return saved;
  } catch {}
  return null;
}

function pick() {
  const override = typeof window !== 'undefined' ? fromAddress() : null;
  if (override) return override;
  const env = String(import.meta.env.VITE_SITE || '').toLowerCase();
  if (SITES.includes(env)) return env;
  if (typeof window !== 'undefined' && /fieldfalcon/i.test(window.location.hostname)) return 'fieldfalcon';
  return 'oramara';
}

export const SITE = pick();
export const IS_FIELDFALCON = SITE === 'fieldfalcon';

// Where each site lives, so they can link to each other. Change these when the custom domains are ready.
export const SITE_URLS = {
  oramara: String(import.meta.env.VITE_ORAMARA_URL || 'https://oramara.vercel.app').replace(/\/+$/, ''),
  fieldfalcon: String(import.meta.env.VITE_FIELDFALCON_URL || 'https://fieldfalcon.vercel.app').replace(/\/+$/, '')
};
