import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { istDay } from '../src/modules/admin/analytics.service';
import { createBrowser, loggedIn, PASSWORD, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(async () => {
  await prisma.$disconnect();
});

const address = {
  fullName: 'Asha Rao',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
};

/** Shirts at ₹500 + 5% GST in a "Shirts" category; few left of one size. */
async function shirts() {
  const category = await prisma.category.create({
    data: { name: 'Shirts', slug: `shirts-${randomUUID()}` },
  });
  const product = await prisma.product.create({
    data: {
      title: 'Linen shirt',
      slug: `linen-${randomUUID()}`,
      description: 'Test',
      status: 'ACTIVE',
      gstRate: 5,
      categoryId: category.id,
      variants: {
        create: [
          { sku: 'LIN-M', size: 'M', pricePaise: 50_000, stock: 20 },
          { sku: 'LIN-L', size: 'L', pricePaise: 50_000, stock: 3, lowStockThreshold: 5 },
        ],
      },
    },
    include: { variants: true },
  });
  return product.variants.find((v) => v.size === 'M')!.id;
}

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

async function order(
  customer: Awaited<ReturnType<typeof loggedIn>>,
  variantId: string,
  quantity: number,
) {
  const addressId = (await customer.post('/me/addresses', address).expect(201)).body.data.id;
  await customer.post('/me/cart/items', { variantId, quantity }).expect(200);
  const quote = (await customer.post('/me/checkout/quote', { paymentMethod: 'COD' }).expect(200))
    .body.data;
  return (
    await customer
      .post('/me/orders', {
        addressId,
        paymentMethod: 'COD',
        idempotencyKey: randomUUID(),
        expectedTotalPaise: quote.grandTotalPaise,
      })
      .expect(201)
  ).body.data as { id: string; orderNumber: string; totalPaise: number };
}

/** Two orders, one cancelled, and one shirt of the first returned and refunded by transfer. */
async function shopHistory() {
  const variantId = await shirts();
  const boss = await admin();
  const asha = await loggedIn('asha@example.com');
  const ravi = await loggedIn('ravi@example.com');
  const first = await order(asha, variantId, 2);
  const second = await order(ravi, variantId, 1);
  const third = await order(ravi, variantId, 1);
  await boss.patch(`/admin/orders/${third.id}/status`, { status: 'CANCELLED' }).expect(200);

  await boss
    .post(`/admin/orders/${first.id}/shipments`, {
      mode: 'MANUAL',
      courierName: 'Delhivery',
      awbCode: 'DLV-1001',
    })
    .expect(201);
  await boss.patch(`/admin/orders/${first.id}/status`, { status: 'DELIVERED' }).expect(200);
  const itemId = (await asha.get(`/me/orders/${first.id}`).expect(200)).body.data.items[0].id;
  const ret = (
    await asha
      .post(`/me/orders/${first.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(201)
  ).body.data.returns[0];
  await boss
    .post(`/admin/orders/${first.id}/returns/${ret.id}/approve`, { pickup: 'CUSTOMER' })
    .expect(200);
  await boss
    .post(`/admin/orders/${first.id}/returns/${ret.id}/receive`, {
      items: [{ returnItemId: ret.items[0].id, restock: true }],
    })
    .expect(200);
  await boss
    .post(`/admin/orders/${first.id}/returns/${ret.id}/refund-sent`, { reference: 'UTR1' })
    .expect(200);
  return { boss, asha, ravi, first, second, third };
}

describe('analytics', () => {
  it('counts sales, refunds, products and payment methods for the range', async () => {
    const { boss, first, second } = await shopHistory();
    const res = await boss.get('/admin/analytics').expect(200);
    const data = res.body.data;
    const today = istDay(new Date());
    expect(data.range.to).toBe(today);
    expect(data.daily).toHaveLength(30);
    expect(data.totals).toEqual({
      salesPaise: first.totalPaise + second.totalPaise,
      refundsPaise: 52_500, // one shirt: ₹500 + ₹25 GST
      netSalesPaise: first.totalPaise + second.totalPaise - 52_500,
      orders: 2, // the cancelled one is not a sale
      units: 3,
      averageOrderPaise: Math.round((first.totalPaise + second.totalPaise) / 2),
      newCustomers: 2, // the admin is not a customer
      returnedUnits: 1,
    });
    expect(data.daily.at(-1)).toEqual({
      date: today,
      orders: 2,
      salesPaise: first.totalPaise + second.totalPaise,
    });
    expect(data.previousTotals.orders).toBe(0);
    expect(data.topProducts).toEqual([
      expect.objectContaining({
        title: 'Linen shirt',
        units: 3,
        salesPaise: 157_500,
        returnedUnits: 1,
      }),
    ]);
    expect(data.categories).toEqual([
      expect.objectContaining({ name: 'Shirts', units: 3, salesPaise: 157_500 }),
    ]);
    expect(data.payments).toEqual([
      { method: 'COD', orders: 2, salesPaise: first.totalPaise + second.totalPaise },
      { method: 'RAZORPAY', orders: 0, salesPaise: 0 },
    ]);
  });

  it('puts orders on the India day they were placed', async () => {
    const { boss, second } = await shopHistory();
    // 20:00 in London on 1 Dec is 01:30 on 2 Dec in India.
    await prisma.order.update({
      where: { id: second.id },
      data: { createdAt: new Date('2026-12-01T20:00:00Z') },
    });
    const day = (d: string) => boss.get(`/admin/analytics?from=${d}&to=${d}`).expect(200);
    expect((await day('2026-12-01')).body.data.totals.orders).toBe(0);
    const res = await day('2026-12-02');
    expect(res.body.data.totals.orders).toBe(1);
    expect(res.body.data.previous).toEqual({ from: '2026-12-01', to: '2026-12-01' });
  });

  it('refuses ranges that make no sense', async () => {
    const boss = await admin();
    await boss.get('/admin/analytics?from=2026-12-05&to=2026-12-01').expect(400);
    await boss.get('/admin/analytics?from=2024-01-01&to=2026-01-01').expect(400);
    await boss.get('/admin/analytics?from=2026-02-30').expect(400);
  });
});

describe('the overview', () => {
  it('lists work waiting for the shop', async () => {
    const { boss } = await shopHistory();
    const { attention } = (await boss.get('/admin/overview').expect(200)).body.data;
    expect(attention).toMatchObject({
      toShip: 1, // Ravi's order
      openReturns: 0,
      manualRefunds: 0,
      failedRefunds: 0,
      pendingReviews: 0,
    });
    expect(attention.lowStock).toEqual([
      expect.objectContaining({
        productTitle: 'Linen shirt',
        label: 'L',
        sku: 'LIN-L',
        stock: 3,
        threshold: 5,
      }),
    ]);
  });
});

describe('customers', () => {
  it('lists customers with what they spent, and finds them by name or email', async () => {
    const { boss, first } = await shopHistory();
    const list = (await boss.get('/admin/customers?q=asha').expect(200)).body;
    expect(list.meta.total).toBe(1);
    expect(list.data[0]).toMatchObject({
      email: 'asha@example.com',
      orders: 1,
      spentPaise: first.totalPaise,
      blocked: false,
      verified: true,
    });
    const detail = (await boss.get(`/admin/customers/${list.data[0].id}`).expect(200)).body.data;
    expect(detail).toMatchObject({ addresses: 1, reviews: 0, role: 'CUSTOMER' });
    expect(detail.recentOrders).toEqual([
      expect.objectContaining({ orderNumber: first.orderNumber }),
    ]);
    expect((await boss.get('/admin/customers').expect(200)).body.meta.total).toBe(2);
  });

  it('blocks a customer at once, and only customers', async () => {
    const { boss, asha, ravi } = await shopHistory();
    const id = (await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } })).id;
    const res = await boss
      .patch(`/admin/customers/${id}/block`, { blocked: true, reason: 'Fake orders' })
      .expect(200);
    expect(res.body.data.blocked).toBe(true);
    await asha.get('/me/orders').expect(401);
    await ravi.get('/me/orders').expect(200); // others are unaffected
    const browser = await createBrowser();
    await browser
      .post('/auth/login', { email: 'asha@example.com', password: PASSWORD })
      .expect(403);
    expect((await boss.get('/admin/customers?blocked=true').expect(200)).body.data).toHaveLength(1);

    await boss.patch(`/admin/customers/${id}/block`, { blocked: false }).expect(200);
    await browser
      .post('/auth/login', { email: 'asha@example.com', password: PASSWORD })
      .expect(200);

    const bossId = (await prisma.user.findUniqueOrThrow({ where: { email: 'boss@example.com' } }))
      .id;
    await boss.patch(`/admin/customers/${bossId}/block`, { blocked: true }).expect(409);

    const activity = (await boss.get(`/admin/activity?entity=customer&entityId=${id}`).expect(200))
      .body.data;
    expect(activity.map((a: { action: string }) => a.action)).toEqual([
      'customer.unblock',
      'customer.block',
    ]);
    expect(activity[1]).toMatchObject({
      actorEmail: 'boss@example.com',
      changes: { reason: 'Fake orders' },
    });
  });

  it('is for admins only', async () => {
    const shopper = await loggedIn('asha@example.com');
    await shopper.get('/admin/customers').expect(403);
    await shopper.get('/admin/analytics').expect(403);
    await shopper.get('/admin/reports/gst.csv').expect(403);
  });
});

describe('reports', () => {
  it('downloads every order as CSV, made safe for spreadsheets', async () => {
    const { boss, first, third } = await shopHistory();
    await prisma.user.update({
      where: { email: 'asha@example.com' },
      data: { name: '=HYPERLINK("http://x")' },
    });
    const res = await boss.get('/admin/reports/orders.csv').expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="orders-.+\.csv"/);
    const lines = res.text.replace('﻿', '').trim().split('\r\n');
    expect(lines).toHaveLength(4); // header + 3 orders, cancelled included
    expect(lines[0]).toMatch(/^Order date,Order number,Status/);
    const asha = lines.find((l) => l.includes(first.orderNumber))!;
    expect(asha).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(asha).toContain(',525.00'); // refunded
    const cancelled = await boss.get('/admin/reports/orders.csv?status=CANCELLED').expect(200);
    expect(cancelled.text).toContain(third.orderNumber);
    expect(cancelled.text.trim().split('\r\n')).toHaveLength(2);
  });

  it('lists GST per line, adding up to each order total', async () => {
    const { boss, first, third } = await shopHistory();
    const res = await boss.get('/admin/reports/gst.csv').expect(200);
    const rows = res.text
      .replace('﻿', '')
      .trim()
      .split('\r\n')
      .map((l) => l.split(','));
    expect(rows[0]).toEqual([
      'Order date',
      'Order number',
      'Customer state',
      'Product',
      'Variant',
      'SKU',
      'Quantity',
      'GST rate %',
      'Taxable value',
      'GST',
      'Line total',
      'Refunded quantity',
    ]);
    const mine = rows.filter((r) => r[1] === first.orderNumber);
    expect(mine[0]).toEqual([
      expect.any(String),
      first.orderNumber,
      'Karnataka',
      'Linen shirt',
      'M',
      'LIN-M',
      '2',
      '5',
      '1000.00',
      '50.00',
      '1050.00',
      '1',
    ]);
    const sum = mine.reduce((s, r) => s + Number(r[10]), 0);
    expect(Math.round(sum * 100)).toBe(first.totalPaise);
    expect(rows.some((r) => r[1] === third.orderNumber)).toBe(false); // cancelled: not a sale
  });
});
