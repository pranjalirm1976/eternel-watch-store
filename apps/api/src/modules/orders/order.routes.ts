import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  adminOrderQuerySchema,
  cancelOrderSchema,
  checkoutQuoteSchema,
  createShipmentSchema,
  idSchema,
  orderStatusUpdateSchema,
  paginationQuerySchema,
  placeOrderSchema,
  verifyPaymentSchema,
  type AdminOrderQuery,
  type PaginationQuery,
} from '@shop/shared';
import { actorOf, audit } from '../../lib/audit';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import { checkoutQuote, placeOrder } from './checkout.service';
import * as orders from './order.service';
import { verifyPayment } from './payment.service';
import { retryRefund } from './refund.service';
import { createShipment, refreshTracking } from './shipping.service';

const one = z.object({ id: idSchema });
const two = z.object({ id: idSchema, refundId: idSchema });
const shipmentParams = z.object({ id: idSchema, shipmentId: idSchema });
const idOf = (res: Response) => (res.locals.params as z.infer<typeof one>).id;

/** The customer's own checkout and orders. Mounted under /me. */
export function createMyOrderRouter() {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(AppError.tooManyRequests()),
  });

  router.post('/checkout/quote', validate({ body: checkoutQuoteSchema }), async (req, res) => {
    res.json({ data: await checkoutQuote(getAuth(req).user.id, req.body.paymentMethod) });
  });

  router.get('/orders', validate({ query: paginationQuerySchema }), async (req, res) => {
    res.json(await orders.listOrders(getAuth(req).user.id, res.locals.query as PaginationQuery));
  });

  router.post('/orders', limit, validate({ body: placeOrderSchema }), async (req, res) => {
    res.status(201).json({ data: await placeOrder(getAuth(req).user.id, req.body) });
  });

  router.get('/orders/:id', validate({ params: one }), async (req, res) => {
    res.json({ data: await orders.getOrder(idOf(res), getAuth(req).user.id) });
  });

  router.post(
    '/orders/:id/cancel',
    limit,
    validate({ params: one, body: cancelOrderSchema }),
    async (req, res) => {
      const data = await orders.cancelMyOrder(getAuth(req).user.id, idOf(res), req.body.reason);
      res.json({ data });
    },
  );

  router.post(
    '/orders/:id/verify',
    limit,
    validate({ params: one, body: verifyPaymentSchema }),
    async (req, res) => {
      const userId = getAuth(req).user.id;
      await verifyPayment(userId, idOf(res), req.body);
      res.json({ data: await orders.getOrder(idOf(res), userId) });
    },
  );

  return router;
}

/** Mounted inside the admin router, so the admin role is already required. */
export function createAdminOrderRouter() {
  const router = Router();

  router.get('/', validate({ query: adminOrderQuerySchema }), async (_req, res) => {
    res.json(await orders.listAdminOrders(res.locals.query as AdminOrderQuery));
  });

  router.get('/:id', validate({ params: one }), async (_req, res) => {
    res.json({ data: await orders.getAdminOrder(idOf(res)) });
  });

  router.patch(
    '/:id/status',
    validate({ params: one, body: orderStatusUpdateSchema }),
    async (req, res) => {
      res.json({ data: await orders.setOrderStatus(actorOf(req), idOf(res), req.body) });
    },
  );

  // Send the order: book a courier through Shiprocket, or record one typed in by hand.
  router.post(
    '/:id/shipments',
    validate({ params: one, body: createShipmentSchema }),
    async (req, res) => {
      await createShipment(actorOf(req), idOf(res), req.body);
      res.status(201).json({ data: await orders.getAdminOrder(idOf(res)) });
    },
  );

  router.post(
    '/:id/shipments/:shipmentId/refresh',
    validate({ params: shipmentParams }),
    async (_req, res) => {
      const { id, shipmentId } = res.locals.params as z.infer<typeof shipmentParams>;
      await refreshTracking(id, shipmentId);
      res.json({ data: await orders.getAdminOrder(id) });
    },
  );

  router.post('/:id/refunds/:refundId/retry', validate({ params: two }), async (req, res) => {
    const { id, refundId } = res.locals.params as z.infer<typeof two>;
    await retryRefund(id, refundId);
    await audit(actorOf(req), 'order.refund.retry', id, { refundId });
    res.json({ data: await orders.getAdminOrder(id) });
  });

  return router;
}
