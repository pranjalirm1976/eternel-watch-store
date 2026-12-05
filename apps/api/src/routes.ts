import { Router } from 'express';
import { requireAuth, requireRole } from './middleware/authenticate';
import { createAdminRouter } from './modules/admin/admin.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createGuestCartRouter } from './modules/cart/cart.routes';
import { createCatalogRouter } from './modules/catalog/catalog.routes';
import { healthRouter } from './modules/health/health.routes';
import { createMeRouter } from './modules/users/me.routes';

/** Every feature module plugs in here. The storefront and the admin panel call these same routes. */
export function createApiRouter() {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter());
  router.use('/me', requireAuth, createMeRouter());
  // One gate for the whole admin area: a new admin route can't forget the role check.
  router.use('/admin', requireAuth, requireRole('ADMIN'), createAdminRouter());

  // Public catalog: /categories, /collections, /products
  router.use(createCatalogRouter());
  router.use('/cart', createGuestCartRouter());
  return router;
}
