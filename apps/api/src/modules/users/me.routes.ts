import { Router } from 'express';
import { changePasswordSchema, updateProfileSchema } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { createAddressRouter } from '../addresses/address.routes';
import { createAuthLimiters } from '../auth/auth.limiters';
import { changePassword } from '../auth/auth.service';
import { toPublicUser } from './user.mapper';
import { createMyReviewRouter } from '../reviews/review.routes';
import { createWishlistRouter } from '../wishlist/wishlist.routes';
import { createCartRouter } from '../cart/cart.routes';
import { createMyOrderRouter } from '../orders/order.routes';

/** Everything under /me acts on the logged-in user only. The id never comes from the client. */
export function createMeRouter() {
  const router = Router();
  const limit = createAuthLimiters();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/', (req, res) => {
    res.json({ data: getAuth(req).user });
  });

  // zod strips unknown fields, so sending { "role": "ADMIN" } here does nothing.
  router.patch('/', validate({ body: updateProfileSchema }), async (req, res) => {
    const user = await prisma.user.update({ where: { id: getAuth(req).user.id }, data: req.body });
    res.json({ data: toPublicUser(user) });
  });

  router.patch(
    '/password',
    limit.token,
    validate({ body: changePasswordSchema }),
    async (req, res) => {
      const { user, sessionId } = getAuth(req);
      await changePassword(user.id, sessionId, req.body.currentPassword, req.body.newPassword);
      res.json({ data: { message: 'Password changed' } });
    },
  );

  router.use('/addresses', createAddressRouter());
  router.use('/reviews', createMyReviewRouter());
  router.use('/wishlist', createWishlistRouter());
  router.use('/cart', createCartRouter());
  router.use(createMyOrderRouter());

  return router;
}
