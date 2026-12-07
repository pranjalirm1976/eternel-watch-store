// The shop's own identity, in one place. Products, prices, sizes and stock never belong
// here: they come from the API.

export const STORE_NAME = 'ÉTERNEL';

export const TAGLINE = 'Timeless horology.';

/** The watch in the 3D model (public/models): its product page shows it instead of photos. */
export const FLAGSHIP_SLUG = 'chronograph-x';

/** The main menu. */
export const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Watches', href: '/products' },
  { label: '3D Inspector', href: '/viewer' },
  { label: 'Contact', href: '/contact' },
] as const;
