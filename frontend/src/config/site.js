// oramara/frontend/src/config/site.js
// One codebase, two websites. Oramara (the biostimulant brand) and FieldFalcon (the satellite turf app).
// For now FieldFalcon is a section of the Oramara site at /fieldfalcon, so it needs no domain of its own.
// Which one shows is picked in this order:
//   1. A FieldFalcon domain, or VITE_SITE=fieldfalcon in a Vercel project: FieldFalcon at the root
//   2. An address starting /fieldfalcon: FieldFalcon, with every FieldFalcon page under that path
//   3. ?site=fieldfalcon (older preview links): moved to the same page under /fieldfalcon
// Everything else shows Oramara.

export const FF_PATH = '/fieldfalcon';
const hasWindow = typeof window !== 'undefined';

const ownDomain =
  String(import.meta.env.VITE_SITE || '').toLowerCase() === 'fieldfalcon' || (hasWindow && /fieldfalcon/i.test(window.location.hostname));

function underPath() {
  if (!hasWindow) return false;
  const { pathname, search, hash } = window.location;
  if (pathname === FF_PATH || pathname.startsWith(`${FF_PATH}/`)) return true;
  const params = new URLSearchParams(search);
  if (params.get('site') !== 'fieldfalcon') return false;
  params.delete('site');
  const rest = params.toString();
  window.history.replaceState(null, '', `${FF_PATH}${pathname === '/' ? '' : pathname}${rest ? `?${rest}` : ''}${hash}`);
  return true;
}

export const IS_FIELDFALCON = ownDomain || underPath();
export const SITE = IS_FIELDFALCON ? 'fieldfalcon' : 'oramara';

// Where FieldFalcon's pages start: '' on its own domain, /fieldfalcon inside the Oramara site, '' for Oramara pages.
// The router adds it to every link it makes; plain <a href> links and full page moves add it with ffPath.
export const FF_BASE = IS_FIELDFALCON && !ownDomain ? FF_PATH : '';
export const ffPath = (path = '/') => `${FF_BASE}${path}` || '/';

// Where each site lives, so they can link to each other
const oramaraUrl = String(import.meta.env.VITE_ORAMARA_URL || 'https://oramara.vercel.app').replace(/\/+$/, '');
export const SITE_URLS = {
  oramara: oramaraUrl,
  fieldfalcon: String(import.meta.env.VITE_FIELDFALCON_URL || `${oramaraUrl}${FF_PATH}`).replace(/\/+$/, '')
};
