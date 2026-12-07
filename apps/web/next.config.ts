import type { NextConfig } from 'next';
import { PUBLIC_API_URL } from './src/lib/config';
import { contentSecurityPolicy } from './src/lib/csp';

/** Browser security settings for every page. */
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: contentSecurityPolicy(PUBLIC_API_URL, process.env.NODE_ENV === 'development'),
  },
  { key: 'X-Frame-Options', value: 'DENY' }, // no framing: stops click-jacking
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
