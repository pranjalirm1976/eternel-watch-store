import { Router, type Response } from 'express';
import { z } from 'zod';
import { couponSchema, idSchema, type AdminCoupon, type CouponInput } from '@shop/shared';
import type { Coupon } from '../../generated/prisma/client';
import { actorOf, audit } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';

const params = z.object({ id: idSchema });
const idOf = (res: Response) => (res.locals.params as z.infer<typeof params>).id;

const toDto = (c: Coupon): AdminCoupon => ({
  id: c.id,
  code: c.code,
  description: c.description,
  type: c.type,
  value: c.value,
  maxDiscountPaise: c.maxDiscountPaise,
  minOrderPaise: c.minOrderPaise,
  startsAt: c.startsAt?.toISOString() ?? null,
  endsAt: c.endsAt?.toISOString() ?? null,
  usageLimit: c.usageLimit,
  perUserLimit: c.perUserLimit,
  usedCount: c.usedCount,
  isActive: c.isActive,
});

async function checkCodeFree(code: string, id?: string) {
  if (await prisma.coupon.count({ where: { code, NOT: id ? { id } : undefined } })) {
    throw AppError.conflict(`The code ${code} already exists`);
  }
}

/** Coupon management. Mounted inside the admin router, so the admin role is already required. */
export function createAdminCouponRouter() {
  const router = Router();

  router.get('/', async (_req, res) => {
    const rows = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    res.json({ data: rows.map(toDto) });
  });

  router.post('/', validate({ body: couponSchema }), async (req, res) => {
    const input = req.body as CouponInput;
    await checkCodeFree(input.code);
    const row = await prisma.coupon.create({ data: input });
    await audit(actorOf(req), 'coupon.create', row.id, input);
    res.status(201).json({ data: toDto(row) });
  });

  router.patch('/:id', validate({ params, body: couponSchema }), async (req, res) => {
    const input = req.body as CouponInput;
    await checkCodeFree(input.code, idOf(res));
    const row = await prisma.coupon.update({ where: { id: idOf(res) }, data: input });
    await audit(actorOf(req), 'coupon.update', row.id, input);
    res.json({ data: toDto(row) });
  });

  router.delete('/:id', validate({ params }), async (req, res) => {
    const id = idOf(res);
    if (await prisma.couponRedemption.count({ where: { couponId: id } })) {
      throw AppError.conflict('This coupon has been used. Switch it off instead.');
    }
    const row = await prisma.coupon.delete({ where: { id } });
    await audit(actorOf(req), 'coupon.delete', id, { code: row.code });
    res.json({ data: { message: 'Coupon deleted' } });
  });

  return router;
}
