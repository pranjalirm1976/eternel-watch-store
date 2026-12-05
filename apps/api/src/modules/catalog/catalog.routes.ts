import { Router } from 'express';
import { z } from 'zod';
import { productListQuerySchema, slugSchema, type ProductListQuery } from '@shop/shared';
import { validate } from '../../middleware/validate';
import { toCategory } from './catalog.mapper';
import { visibleCategories } from './category.service';
import { listActiveCollections } from './collection.service';
import { getPublicProduct, listProducts } from './product.service';

const params = z.object({ slug: slugSchema });

/** The public, read-only catalog. Drafts and hidden categories never appear here. */
export function createCatalogRouter() {
  const router = Router();

  router.get('/categories', async (_req, res) => {
    res.json({ data: (await visibleCategories()).map(toCategory) });
  });

  router.get('/collections', async (_req, res) => {
    res.json({ data: await listActiveCollections() });
  });

  router.get('/products', validate({ query: productListQuerySchema }), async (_req, res) => {
    res.json(await listProducts(res.locals.query as ProductListQuery));
  });

  router.get('/products/:slug', validate({ params }), async (_req, res) => {
    const { slug } = res.locals.params as z.infer<typeof params>;
    res.json({ data: await getPublicProduct(slug) });
  });

  return router;
}
