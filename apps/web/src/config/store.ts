// The shop's own identity, in one place. Products, prices, sizes and stock never belong
// here: they come from the API.

export const STORE_NAME = 'ÉTERNEL';

export const TAGLINE = 'Timeless horology.';

/** The main menu. */
export const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Watches', href: '/products' },
  { label: 'Contact', href: '/contact' },
] as const;
