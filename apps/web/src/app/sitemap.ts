import type { MetadataRoute } from 'next';
import type { ProductCard } from '@shop/shared';
import { api } from '@/lib/api-client';
import { getCategories } from '@/lib/catalog';
import { SITE_URL } from '@/lib/config';

const PAGES = [
  '',
  '/products',
  '/viewer',
  '/contact',
  '/shipping-policy',
  '/returns-policy',
  '/privacy',
  '/terms',
];

/** Every page Google should know about: the shop pages, categories and each product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products: ProductCard[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await api<ProductCard[]>(`/products?limit=100&page=${page}`, { cache: 'no-store' });
    products.push(...res.data);
    if (!res.meta || page >= res.meta.totalPages) break;
  }
  const categories = await getCategories();
  return [
    ...PAGES.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...categories.map((c) => ({ url: `${SITE_URL}/products?category=${c.slug}` })),
    ...products.map((p) => ({ url: `${SITE_URL}/products/${p.slug}` })),
  ];
}
