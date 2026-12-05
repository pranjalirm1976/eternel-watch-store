// The shop's own identity, in one place. Products, prices, sizes and stock never belong
// here: they come from the API.

export const STORE_NAME = 'Genze Fashion';

export const TAGLINE = 'Off the rack, never ordinary.';

/** "About" and "Contact" are added once their pages have text. */
export const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/products' },
] as const;
