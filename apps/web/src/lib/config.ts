// Central place for the web app's settings.
// The web app has NO database credentials, on purpose. All data comes from the API.

/** API base URL used from the browser. Inlined at build time (NEXT_PUBLIC_ prefix). */
export const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** API base URL used from server code (Server Components, route handlers). */
export const SERVER_API_URL = process.env.API_URL ?? PUBLIC_API_URL;
