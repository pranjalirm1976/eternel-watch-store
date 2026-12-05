import { Router } from 'express';
import type { AdminOverview } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { createAdminCatalogRouter } from './catalog.routes';

/** Mounted behind requireAuth + requireRole('ADMIN'), so every route here is admin-only. */
export function createAdminRouter() {
  const router = Router();

  router.get('/overview', async (_req, res) => {
    const [customers, verifiedCustomers, products, orders] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'CUSTOMER', emailVerifiedAt: { not: null } } }),
      prisma.product.count(),
      prisma.order.count(),
    ]);
    const data: AdminOverview = { customers, verifiedCustomers, products, orders };
    res.set('Cache-Control', 'no-store').json({ data });
  });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(createAdminCatalogRouter());

  return router;
}
