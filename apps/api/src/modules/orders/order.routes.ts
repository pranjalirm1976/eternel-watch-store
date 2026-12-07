import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  adminOrderQuerySchema,
  adminReturnQuerySchema,
  approveReturnSchema,
  createReturnSchema,
  manualRefundSchema,
  receiveReturnSchema,
  rejectReturnSchema,
  type AdminReturnQuery,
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
import * as returns from './returns.service';
import { createShipment, refreshTracking } from './shipping.service';

const one = z.object({ id: idSchema });
const two = z.object({ id: idSchema, refundId: idSchema });
const shipmentParams = z.object({ id: idSchema, shipmentId: idSchema });
const returnParams = z.object({ id: idSchema, returnId: idSchema });
const returnOf = (res: Response) => res.locals.params as z.infer<typeof returnParams>;
const idOf = (res: Response) => (res.locals.params as z.infer<typeof one>).id;

/** The customer's own checkout and orders. Mounted under /me. */
export function createMyOrderRouter() {
  const router = Router();
  const perQuarterHour = (max: number) =>
    rateLimit({
      windowMs: 15 * 60_000,
      limit: max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => next(AppError.tooManyRequests()),
    });
  const limit = perQuarterHour(30);
  const quoteLimit = perQuarterHour(120);

  router.post(
    '/checkout/quote',
    quoteLimit,
    validate({ body: checkoutQuoteSchema }),
    async (req, res) => {
      res.json({ data: await checkoutQuote(getAuth(req).user.id, req.body.paymentMethod) });
    },
  );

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

  // Returns and size exchanges.
  router.post(
    '/orders/:id/returns',
    limit,
    validate({ params: one, body: createReturnSchema }),
    async (req, res) => {
      const userId = getAuth(req).user.id;
      await returns.requestReturn(userId, idOf(res), req.body);
      res.status(201).json({ data: await orders.getOrder(idOf(res), userId) });
    },
  );

  router.post(
    '/orders/:id/returns/:returnId/cancel',
    limit,
    validate({ params: returnParams }),
    async (req, res) => {
      const userId = getAuth(req).user.id;
      const { id, returnId } = returnOf(res);
      await returns.cancelMyReturn(userId, id, returnId);
      res.json({ data: await orders.getOrder(id, userId) });
    },
  );

  return router;
}

/** Returns across all orders, newest first. Mounted inside the admin router. */
export function createAdminReturnRouter() {
  const router = Router();
  router.get('/', validate({ query: adminReturnQuerySchema }), async (_req, res) => {
    res.json(await returns.listAdminReturns(res.locals.query as AdminReturnQuery));
  });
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

  router.post(
    '/:id/returns/:returnId/approve',
    validate({ params: returnParams, body: approveReturnSchema }),
    async (req, res) => {
      const { id, returnId } = returnOf(res);
      await returns.approveReturn(actorOf(req), id, returnId, req.body);
      res.json({ data: await orders.getAdminOrder(id) });
    },
  );

  router.post(
    '/:id/returns/:returnId/reject',
    validate({ params: returnParams, body: rejectReturnSchema }),
    async (req, res) => {
      const { id, returnId } = returnOf(res);
      await returns.rejectReturn(actorOf(req), id, returnId, req.body.note);
      res.json({ data: await orders.getAdminOrder(id) });
    },
  );

  router.post(
    '/:id/returns/:returnId/receive',
    validate({ params: returnParams, body: receiveReturnSchema }),
    async (req, res) => {
      const { id, returnId } = returnOf(res);
      await returns.receiveReturn(actorOf(req), id, returnId, req.body);
      res.json({ data: await orders.getAdminOrder(id) });
    },
  );

  router.post(
    '/:id/returns/:returnId/refund-sent',
    validate({ params: returnParams, body: manualRefundSchema }),
    async (req, res) => {
      const { id, returnId } = returnOf(res);
      await returns.recordManualRefund(actorOf(req), id, returnId, req.body.reference);
      res.json({ data: await orders.getAdminOrder(id) });
    },
  );

  router.post(
    '/:id/returns/:returnId/ship',
    validate({ params: returnParams, body: createShipmentSchema }),
    async (req, res) => {
      const { id, returnId } = returnOf(res);
      await returns.shipExchange(actorOf(req), id, returnId, req.body);
      res.status(201).json({ data: await orders.getAdminOrder(id) });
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
