import { Router, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  applyCouponSchema,
  cartItemSchema,
  cartQuantitySchema,
  guestCartSchema,
  idSchema,
  type GuestCart,
} from '@shop/shared';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import * as cart from './cart.service';
import { buildCartView } from './cart.view';

const params = z.object({ variantId: idSchema });
const variantIdOf = (res: Response) => (res.locals.params as z.infer<typeof params>).variantId;

/** Stops someone discovering coupon codes by trying thousands of them. */
const couponLimiter = (skip?: (req: Request) => boolean) =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    ...(skip ? { skip } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(AppError.tooManyRequests('Too many coupon attempts. Please wait a few minutes.')),
  });

/** Prices a guest's browser cart. Nothing is saved. Mounted at /cart. */
export function createGuestCartRouter() {
  const router = Router();
  const limit = couponLimiter((req) => !(req.body as { couponCode?: unknown })?.couponCode);

  router.post('/quote', limit, validate({ body: guestCartSchema }), async (req, res) => {
    const { items, couponCode } = req.body as GuestCart;
    const view = await buildCartView(items, couponCode ? { code: couponCode } : null);
    res.set('Cache-Control', 'no-store').json({ data: view });
  });

  return router;
}

/** The logged-in customer's saved cart. Mounted at /me/cart. */
export function createCartRouter() {
  const router = Router();
  const limit = couponLimiter();

  router.get('/', async (req, res) => {
    res.json({ data: await cart.getCart(getAuth(req).user.id) });
  });

  router.post('/items', validate({ body: cartItemSchema }), async (req, res) => {
    res.json({ data: await cart.addItem(getAuth(req).user.id, req.body) });
  });

  router.patch(
    '/items/:variantId',
    validate({ params, body: cartQuantitySchema }),
    async (req, res) => {
      const data = await cart.setQuantity(
        getAuth(req).user.id,
        variantIdOf(res),
        req.body.quantity,
      );
      res.json({ data });
    },
  );

  router.delete('/items/:variantId', validate({ params }), async (req, res) => {
    res.json({ data: await cart.removeItem(getAuth(req).user.id, variantIdOf(res)) });
  });

  router.post('/merge', validate({ body: guestCartSchema }), async (req, res) => {
    res.json({ data: await cart.mergeGuestCart(getAuth(req).user.id, req.body) });
  });

  router.post('/coupon', limit, validate({ body: applyCouponSchema }), async (req, res) => {
    res.json({ data: await cart.applyCoupon(getAuth(req).user.id, req.body.code) });
  });

  router.delete('/coupon', async (req, res) => {
    res.json({ data: await cart.removeCoupon(getAuth(req).user.id) });
  });

  return router;
}
