import { Router } from 'express';
import type { AdminOverview } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { createAdminCatalogRouter } from './catalog.routes';
import { createAdminReviewRouter } from '../reviews/review.routes';
import { createAdminCouponRouter } from '../coupons/coupon.routes';
import { createAdminOrderRouter, createAdminReturnRouter } from '../orders/order.routes';

/** Mounted behind requireAuth + requireRole('ADMIN'), so every route here is admin-only. */
export function createAdminRouter() {
  const router = Router();

  router.get('/overview', async (_req, res) => {
    const [customers, verifiedCustomers, products, orders, pendingReviews] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'CUSTOMER', emailVerifiedAt: { not: null } } }),
      prisma.product.count(),
      prisma.order.count(),
      prisma.review.count({ where: { status: 'PENDING' } }),
    ]);
    const data: AdminOverview = {
      customers,
      verifiedCustomers,
      products,
      orders,
      pendingReviews,
    };
    res.set('Cache-Control', 'no-store').json({ data });
  });

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(createAdminCatalogRouter());
  router.use('/reviews', createAdminReviewRouter());
  router.use('/coupons', createAdminCouponRouter());
  router.use('/orders', createAdminOrderRouter());
  router.use('/returns', createAdminReturnRouter());

  return router;
}
