// oramara/frontend/src/config/sections.js
// Clean addresses for the sections of the home page, so links read oramara.vercel.app/product
// rather than oramara.vercel.app/#formats. Each path shows the home page and scrolls to its section.

export const HOME_SECTIONS = {
  '/product': 'formats',
  '/dose-guide': 'dose',
  '/pricing': 'pricing',
  '/contact': 'contact'
};

// Older links with a hash, like /#formats, are moved to the clean address
export const HASH_TO_PATH = {
  '#formats': '/product',
  '#dose': '/dose-guide',
  '#pricing': '/pricing',
  '#contact': '/contact'
};
