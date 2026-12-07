import { Router } from 'express';
import { z } from 'zod';
import {
  LIMITS,
  type StoreInfo,
  paginationQuerySchema,
  productListQuerySchema,
  slugSchema,
  type PaginationQuery,
  type ProductListQuery,
} from '@shop/shared';
import { env } from '../../config/env';
import { validate } from '../../middleware/validate';
import { listProductReviews } from '../reviews/review.service';
import { toCategory } from './catalog.mapper';
import { visibleCategories } from './category.service';
import { listActiveCollections } from './collection.service';
import { homeSlides } from './home.service';
import { getPublicProduct } from './product.service';
import { productFilters, searchProducts } from './search.service';

const params = z.object({ slug: slugSchema });

/** The public, read-only catalog. Drafts and hidden categories never appear here. */
export function createCatalogRouter() {
  const router = Router();

  // Shop settings the storefront shows, e.g. "Free shipping over ₹999".
  router.get('/store-info', (_req, res) => {
    const info: StoreInfo = {
      shippingFeePaise: env.SHIPPING_FEE_PAISE,
      freeShippingAbovePaise: env.FREE_SHIPPING_ABOVE_PAISE,
      codFeePaise: env.COD_FEE_PAISE,
      codMaxPaise: env.COD_MAX_ORDER_PAISE,
      returnWindowDays: LIMITS.returnWindowDays,
      business: {
        legalName: env.STORE_LEGAL_NAME ?? null,
        address: env.STORE_ADDRESS ?? null,
        email: env.STORE_EMAIL ?? null,
        phone: env.STORE_PHONE ?? null,
        gstin: env.STORE_GSTIN ?? null,
      },
    };
    res.json({ data: info });
  });

  // The homepage hero slides, chosen in Admin → Categories.
  router.get('/home', async (_req, res) => {
    res.json({ data: await homeSlides() });
  });

  router.get('/categories', async (_req, res) => {
    res.json({ data: (await visibleCategories()).map(toCategory) });
  });

  router.get('/collections', async (_req, res) => {
    res.json({ data: await listActiveCollections() });
  });

  router.get('/products', validate({ query: productListQuerySchema }), async (_req, res) => {
    res.json(await searchProducts(res.locals.query as ProductListQuery));
  });

  router.get('/product-filters', validate({ query: productListQuerySchema }), async (_req, res) => {
    res.json({ data: await productFilters(res.locals.query as ProductListQuery) });
  });

  router.get(
    '/products/:slug/reviews',
    validate({ params, query: paginationQuerySchema }),
    async (_req, res) => {
      const { slug } = res.locals.params as z.infer<typeof params>;
      res.json(await listProductReviews(slug, res.locals.query as PaginationQuery));
    },
  );

  router.get('/products/:slug', validate({ params }), async (_req, res) => {
    const { slug } = res.locals.params as z.infer<typeof params>;
    res.json({ data: await getPublicProduct(slug) });
  });

  return router;
}
