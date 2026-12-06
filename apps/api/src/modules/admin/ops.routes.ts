import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  activityQuerySchema,
  adminCustomerQuerySchema,
  blockCustomerSchema,
  dateRangeSchema,
  idSchema,
  orderExportQuerySchema,
  type ActivityQuery,
  type AdminCustomerQuery,
  type DateRangeQuery,
  type OrderExportQuery,
} from '@shop/shared';
import { actorOf } from '../../lib/audit';
import { validate } from '../../middleware/validate';
import { analytics } from './analytics.service';
import { getCustomer, listActivity, listCustomers, setBlocked } from './customers.service';
import { gstCsv, ordersCsv } from './reports.service';

const one = z.object({ id: idSchema });
const idOf = (res: Response) => (res.locals.params as z.infer<typeof one>).id;

const download = (res: Response, { csv, name }: { csv: string; name: string }) =>
  res
    .set('Content-Type', 'text/csv; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="${name}"`)
    .send(csv);

/** Analytics, customers, reports and the activity log. Mounted inside the admin router. */
export function createAdminOpsRouter() {
  const router = Router();

  router.get('/analytics', validate({ query: dateRangeSchema }), async (_req, res) => {
    res.json({ data: await analytics(res.locals.query as DateRangeQuery) });
  });

  router.get('/customers', validate({ query: adminCustomerQuerySchema }), async (_req, res) => {
    res.json(await listCustomers(res.locals.query as AdminCustomerQuery));
  });

  router.get('/customers/:id', validate({ params: one }), async (_req, res) => {
    res.json({ data: await getCustomer(idOf(res)) });
  });

  router.patch(
    '/customers/:id/block',
    validate({ params: one, body: blockCustomerSchema }),
    async (req, res) => {
      const { blocked, reason } = req.body as z.infer<typeof blockCustomerSchema>;
      res.json({ data: await setBlocked(actorOf(req), idOf(res), blocked, reason) });
    },
  );

  router.get('/activity', validate({ query: activityQuerySchema }), async (_req, res) => {
    res.json(await listActivity(res.locals.query as ActivityQuery));
  });

  router.get(
    '/reports/orders.csv',
    validate({ query: orderExportQuerySchema }),
    async (_req, res) => {
      download(res, await ordersCsv(res.locals.query as OrderExportQuery));
    },
  );

  router.get('/reports/gst.csv', validate({ query: dateRangeSchema }), async (_req, res) => {
    download(res, await gstCsv(res.locals.query as DateRangeQuery));
  });

  return router;
}
