// Everything about the shop's own identity, in one place. Products, prices, sizes and
// stock never belong here: they come from the API.

export const STORE_NAME = 'YOUR BRAND';

export const HERO = {
  /** The headline is one line in two tones. */
  headlineMuted: 'Fresh off the rail,',
  headlineStrong: 'ready to wear.',
  subline: 'Tap a piece to see it up close.',
} as const;

/**
 * Extra numbers shown beside the piece count, e.g. { value: '…', label: 'GSM FLEECE' }.
 * Add one only when it is true of the products on sale. None are confirmed yet.
 */
export const STATS: readonly { value: string; label: string }[] = [];

/** Which products hang on the home page rail. */
export const RACK = { categorySlug: 'hoodies', size: 10 } as const;

/** "Journal" is left out until there is a page for it. */
export const NAV_LINKS = [
  { label: 'New in', href: '/products' },
  { label: 'Hoodies', href: '/products?category=hoodies' },
  { label: 'Outerwear', href: '/products?category=outerwear' },
] as const;
