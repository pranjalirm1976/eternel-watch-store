import { GEOCODER_ORIGIN } from './config';

/**
 * The Content-Security-Policy: which addresses a page may load from or talk to.
 *
 * Scripts keep 'unsafe-inline' because Next.js puts its own inline scripts into prerendered
 * pages, where a per-request nonce is impossible (see the Next.js CSP guide). So this blocks
 * scripts from other sites, but not injected inline ones: escaping output still matters.
 */
export function contentSecurityPolicy(apiUrl: string, isDev: boolean) {
  const razorpay = 'https://*.razorpay.com';
  const rules: Record<string, string[]> = {
    'default-src': ["'self'"],
    // React needs eval in development only.
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'", // unpacks the 3D model (WebAssembly only, not JavaScript eval)
      'https://checkout.razorpay.com',
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    // Admins may paste image links from any https site.
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'"],
    'connect-src': [
      "'self'",
      new URL(apiUrl).origin,
      'https://api.cloudinary.com', // admin photo uploads
      GEOCODER_ORIGIN, // the address at a pin on the map
      razorpay,
      ...(isDev ? ['ws:'] : []),
    ],
    'frame-src': [razorpay],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}
