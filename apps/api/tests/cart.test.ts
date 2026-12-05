import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function variant(
  extra: { stock?: number; price?: number; status?: 'ACTIVE' | 'DRAFT' } = {},
) {
  const category = await prisma.category.upsert({
    where: { slug: 'shirts' },
    create: { name: 'Shirts', slug: 'shirts' },
    update: {},
  });
  const n = await prisma.product.count();
  const product = await prisma.product.create({
    data: {
      title: `Shirt ${n}`,
      slug: `shirt-${n}`,
      description: 'A shirt for testing',
      status: extra.status ?? 'ACTIVE',
      gstRate: 5,
      categoryId: category.id,
      variants: {
        create: { sku: `SKU-${n}`, pricePaise: extra.price ?? 100_000, stock: extra.stock ?? 5 },
      },
    },
    include: { variants: true },
  });
  return product.variants[0]!.id;
}

const makeCoupon = (extra: object = {}) =>
  prisma.coupon.create({ data: { code: 'SAVE10', type: 'PERCENT', value: 10, ...extra } });

describe('guest quote', () => {
  it('prices from the database and ignores any price the browser sends', async () => {
    const id = await variant();
    await makeCoupon();
    const visitor = await createBrowser();
    const res = await visitor
      .post('/cart/quote', {
        items: [{ variantId: id, quantity: 2, unitPricePaise: 1 }],
        couponCode: 'save10',
        totalPaise: 1,
      })
      .expect(200);
    expect(res.body.data).toMatchObject({
      subtotalPaise: 200_000,
      discountPaise: 20_000,
      taxPaise: 9_000,
      totalPaise: 189_000,
      coupon: { code: 'SAVE10', applied: true },
    });
  });

  it('leaves out drafts and explains shortages', async () => {
    const draft = await variant({ status: 'DRAFT' });
    const low = await variant({ stock: 1 });
    const visitor = await createBrowser();
    const res = await visitor.post('/cart/quote', {
      items: [
        { variantId: draft, quantity: 1 },
        { variantId: low, quantity: 3 },
      ],
    });
    expect(res.body.data.lines).toHaveLength(1);
    expect(res.body.data.lines[0]).toMatchObject({
      problem: 'Only 1 available',
      lineSubtotalPaise: 100_000,
    });
    await visitor.post('/cart/quote', { items: [{ variantId: low, quantity: 999 }] }).expect(400);
  });
});

describe('saved cart', () => {
  it('respects stock, even with simultaneous clicks, and stays private', async () => {
    const id = await variant({ stock: 3 });
    const asha = await loggedIn('asha@example.com');
    const results = await Promise.all(
      [1, 2].map(() => asha.post('/me/cart/items', { variantId: id, quantity: 2 })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    await asha.patch(`/me/cart/items/${id}`, { quantity: 4 }).expect(409);
    await asha.patch(`/me/cart/items/${id}`, { quantity: 3 }).expect(200);

    const ravi = await loggedIn('ravi@example.com');
    expect((await ravi.get('/me/cart')).body.data.lines).toEqual([]);
    await ravi.patch(`/me/cart/items/${id}`, { quantity: 1 }).expect(404);
    expect((await asha.del(`/me/cart/items/${id}`)).body.data.lines).toEqual([]);
  });

  it('lets the quantity be lowered after stock has dropped', async () => {
    const id = await variant({ stock: 5 });
    const asha = await loggedIn('asha@example.com');
    await asha.post('/me/cart/items', { variantId: id, quantity: 5 }).expect(200);
    await prisma.productVariant.update({ where: { id }, data: { stock: 2 } });
    const lower = await asha.patch(`/me/cart/items/${id}`, { quantity: 4 }).expect(200);
    expect(lower.body.data.lines[0].problem).toBe('Only 2 available');
    await asha.patch(`/me/cart/items/${id}`, { quantity: 5 }).expect(409);
  });

  it('merges a guest cart without doubling it', async () => {
    const a = await variant();
    const b = await variant({ stock: 0 });
    const asha = await loggedIn('asha@example.com');
    await asha.post('/me/cart/items', { variantId: a, quantity: 1 }).expect(200);
    const guest = {
      items: [
        { variantId: a, quantity: 2 },
        { variantId: b, quantity: 1 },
      ],
    };
    await asha.post('/me/cart/merge', guest).expect(200);
    const again = await asha.post('/me/cart/merge', guest).expect(200);
    expect(again.body.data.lines).toHaveLength(1);
    expect(again.body.data.lines[0].quantity).toBe(2);
  });

  it('applies a coupon only while it is usable', async () => {
    const id = await variant();
    await makeCoupon({ minOrderPaise: 150_000 });
    const asha = await loggedIn('asha@example.com');
    await asha.post('/me/cart/items', { variantId: id, quantity: 1 });
    await asha.post('/me/cart/coupon', { code: 'SAVE10' }).expect(400);
    await asha.patch(`/me/cart/items/${id}`, { quantity: 2 });
    const applied = await asha.post('/me/cart/coupon', { code: 'save10' }).expect(200);
    expect(applied.body.data.discountPaise).toBe(20_000);

    const smaller = await asha.patch(`/me/cart/items/${id}`, { quantity: 1 });
    expect(smaller.body.data).toMatchObject({
      discountPaise: 0,
      coupon: { applied: false, message: 'Add ₹500 more to use this code' },
    });
    expect((await asha.del('/me/cart/coupon')).body.data.coupon).toBeNull();
  });
});

describe('coupon management', () => {
  it('is for admins and rejects nonsense', async () => {
    const user = await loggedIn('boss@example.com');
    const body = { code: 'new50', type: 'PERCENT', value: 50 };
    await user.post('/admin/coupons', body).expect(403);
    await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
    const made = await user.post('/admin/coupons', body).expect(201);
    expect(made.body.data).toMatchObject({ code: 'NEW50', perUserLimit: 1 });
    await user.post('/admin/coupons', body).expect(409);
    await user.post('/admin/coupons', { ...body, code: 'BIG', value: 101 }).expect(400);
    await user
      .post('/admin/coupons', {
        ...body,
        code: 'DATES',
        startsAt: '2026-02-01T00:00:00.000Z',
        endsAt: '2026-01-01T00:00:00.000Z',
      })
      .expect(400);
    await user.del(`/admin/coupons/${made.body.data.id}`).expect(200);
  });
});
