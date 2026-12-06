import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/config';

/** Search engines may read the shop, not people's accounts, carts or the admin panel. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/account', '/cart', '/checkout', '/login', '/signup', '/session'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
