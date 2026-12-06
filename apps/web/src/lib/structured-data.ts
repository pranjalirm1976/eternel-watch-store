import type { ProductDetail } from '@shop/shared';
import { STORE_NAME } from '@/config/store';
import { SITE_URL } from './config';

/** Prices are stored without GST; shoppers (and Google, in India) see them with it. */
const withGst = (paise: number, rate: number) => Math.round(paise * (1 + rate / 100)) / 100;

/**
 * schema.org Product data, so search results can show the price, stock and rating.
 * Returned as a string ready for a <script type="application/ld+json">.
 */
export function productJsonLd(product: ProductDetail) {
  const prices = product.variants.map((v) => withGst(v.pricePaise, product.gstRate));
  const inStock = product.variants.some((v) => v.inStock);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    image: product.images.map((i) => (i.url.startsWith('/') ? `${SITE_URL}${i.url}` : i.url)),
    url: `${SITE_URL}/products/${product.slug}`,
    category: product.category.name,
    brand: { '@type': 'Brand', name: product.brand ?? STORE_NAME },
    ...(product.variants[0] ? { sku: product.variants[0].sku } : {}),
    ...(prices.length
      ? {
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'INR',
            lowPrice: Math.min(...prices).toFixed(2),
            highPrice: Math.max(...prices).toFixed(2),
            offerCount: product.variants.length,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }
      : {}),
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAvg.toFixed(1),
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };
  return JSON.stringify(data).replaceAll('<', '\u003c');
}
