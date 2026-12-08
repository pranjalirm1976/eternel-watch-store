// Central place for the web app's settings.
// The web app has NO database credentials, on purpose. All data comes from the API.

/** API base URL used from the browser. Inlined at build time (NEXT_PUBLIC_ prefix). */
export const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** API base URL used from server code (Server Components, route handlers). */
export const SERVER_API_URL = process.env.API_URL ?? PUBLIC_API_URL;

/** OpenStreetMap's free address lookup. Its rules: at most one request a second. */
export const GEOCODER_ORIGIN = 'https://nominatim.openstreetmap.org';

/** The shop's public address, for links in the sitemap, share previews and Google. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);

/**
 * Server only: proves to the API that a request comes from this web server, so pages it
 * renders for many visitors don't share one rate limit. Never NEXT_PUBLIC_.
 */
export const INTERNAL_API_KEY =
  typeof window === 'undefined' ? process.env.INTERNAL_API_KEY : undefined;
