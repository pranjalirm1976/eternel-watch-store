import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  adminProductQuerySchema,
  categorySchema,
  collectionProductsSchema,
  collectionSchema,
  colorSchema,
  idSchema,
  imageSchema,
  imageUpdateSchema,
  modelSchema,
  productSchema,
  stockAdjustSchema,
  variantCreateSchema,
  variantUpdateSchema,
  type AdminProductQuery,
} from '@shop/shared';
import { actorOf } from '../../lib/audit';
import { modelUploadSignature, uploadSignature } from '../../lib/cloudinary';
import { validate } from '../../middleware/validate';
import * as categories from '../catalog/category.service';
import * as collections from '../catalog/collection.service';
import * as parts from '../catalog/product-parts.service';
import * as products from '../catalog/product.service';

const one = z.object({ id: idSchema });
const two = z.object({ id: idSchema, colorId: idSchema });
const idOf = (res: Response) => (res.locals.params as z.infer<typeof one>).id;
const idsOf = (res: Response) => res.locals.params as z.infer<typeof two>;

type Work = (req: Request, res: Response) => unknown;
const reply =
  (work: Work, status = 200) =>
  async (req: Request, res: Response) => {
    res.status(status).json({ data: await work(req, res) });
  };

/** Catalog management. Mounted inside the admin router, so the admin role is already required. */
export function createAdminCatalogRouter() {
  const router = Router();

  // Categories
  router.get(
    '/categories',
    reply(() => categories.listAdminCategories()),
  );
  router.post(
    '/categories',
    validate({ body: categorySchema }),
    reply((req) => categories.createCategory(actorOf(req), req.body), 201),
  );
  router.patch(
    '/categories/:id',
    validate({ params: one, body: categorySchema }),
    reply((req, res) => categories.updateCategory(actorOf(req), idOf(res), req.body)),
  );
  router.delete(
    '/categories/:id',
    validate({ params: one }),
    reply(async (req, res) => {
      await categories.deleteCategory(actorOf(req), idOf(res));
      return { message: 'Category deleted' };
    }),
  );

  // Collections
  router.get(
    '/collections',
    reply(() => collections.listAdminCollections()),
  );
  router.post(
    '/collections',
    validate({ body: collectionSchema }),
    reply((req) => collections.createCollection(actorOf(req), req.body), 201),
  );
  router.patch(
    '/collections/:id',
    validate({ params: one, body: collectionSchema }),
    reply((req, res) => collections.updateCollection(actorOf(req), idOf(res), req.body)),
  );
  router.patch(
    '/collections/:id/products',
    validate({ params: one, body: collectionProductsSchema }),
    reply(async (req, res) => {
      await collections.setCollectionProducts(actorOf(req), idOf(res), req.body.productIds);
      return { message: 'Saved' };
    }),
  );
  router.delete(
    '/collections/:id',
    validate({ params: one }),
    reply(async (req, res) => {
      await collections.deleteCollection(actorOf(req), idOf(res));
      return { message: 'Collection deleted' };
    }),
  );

  // Products
  router.get('/products', validate({ query: adminProductQuerySchema }), async (_req, res) => {
    res.json(await products.listAdminProducts(res.locals.query as AdminProductQuery));
  });
  router.post(
    '/products',
    validate({ body: productSchema }),
    reply((req) => products.createProduct(actorOf(req), req.body), 201),
  );
  router.get(
    '/products/:id',
    validate({ params: one }),
    reply((_req, res) => products.getAdminProduct(idOf(res))),
  );
  router.patch(
    '/products/:id',
    validate({ params: one, body: productSchema }),
    reply((req, res) => products.updateProduct(actorOf(req), idOf(res), req.body)),
  );
  router.delete(
    '/products/:id',
    validate({ params: one }),
    reply(async (req, res) => {
      await products.deleteProduct(actorOf(req), idOf(res));
      return { message: 'Product deleted' };
    }),
  );

  // Colours
  router.post(
    '/products/:id/colors',
    validate({ params: one, body: colorSchema }),
    reply((req, res) => parts.addColor(actorOf(req), idOf(res), req.body), 201),
  );
  router.patch(
    '/products/:id/colors/:colorId',
    validate({ params: two, body: colorSchema }),
    reply((req, res) =>
      parts.updateColor(actorOf(req), idsOf(res).id, idsOf(res).colorId, req.body),
    ),
  );
  router.delete(
    '/products/:id/colors/:colorId',
    validate({ params: two }),
    reply((req, res) => parts.deleteColor(actorOf(req), idsOf(res).id, idsOf(res).colorId)),
  );

  // Variants and stock
  router.post(
    '/products/:id/variants',
    validate({ params: one, body: variantCreateSchema }),
    reply((req, res) => parts.addVariant(actorOf(req), idOf(res), req.body), 201),
  );
  router.patch(
    '/variants/:id',
    validate({ params: one, body: variantUpdateSchema }),
    reply((req, res) => parts.updateVariant(actorOf(req), idOf(res), req.body)),
  );
  router.delete(
    '/variants/:id',
    validate({ params: one }),
    reply((req, res) => parts.deleteVariant(actorOf(req), idOf(res))),
  );
  router.post(
    '/variants/:id/stock',
    validate({ params: one, body: stockAdjustSchema }),
    reply((req, res) => parts.adjustStock(actorOf(req), idOf(res), req.body)),
  );
  router.get(
    '/variants/:id/movements',
    validate({ params: one }),
    reply((_req, res) => parts.listMovements(idOf(res))),
  );

  // Images
  router.post(
    '/uploads/signature',
    reply(() => uploadSignature()),
  );
  router.post(
    '/products/:id/images',
    validate({ params: one, body: imageSchema }),
    reply((req, res) => parts.addImage(actorOf(req), idOf(res), req.body), 201),
  );
  router.patch(
    '/images/:id',
    validate({ params: one, body: imageUpdateSchema }),
    reply((req, res) => parts.updateImage(actorOf(req), idOf(res), req.body)),
  );
  router.delete(
    '/images/:id',
    validate({ params: one }),
    reply((req, res) => parts.deleteImage(actorOf(req), idOf(res))),
  );

  // 3D models
  router.post(
    '/uploads/model-signature',
    reply(() => modelUploadSignature()),
  );
  router.patch(
    '/products/:id/model',
    validate({ params: one, body: modelSchema }),
    reply((req, res) => parts.setModel(actorOf(req), idOf(res), req.body.url)),
  );

  return router;
}
