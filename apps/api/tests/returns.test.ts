import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { testOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';
import { resetShiprocketLogin } from '../src/lib/shiprocket';
import { refundForUnits } from '../src/modules/orders/returns.service';
import { loggedIn, resetDatabase } from './helpers';

/** Pretend Shiprocket and Razorpay, so tests never book a courier or move money. */
const fake = {
  shiprocket: [] as { path: string; body: Record<string, unknown> }[],
  razorpayRefunds: [] as { id: string; payment_id: string; amount: number; notes: object }[],
  next: 0,
};

function fakeFetch(url: string, init: { method: string; body?: string }) {
  const body = init.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
  const reply = (data: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(data), { status }));
  if (url.startsWith('https://apiv2.shiprocket.in/v1/external')) {
    const path = url.replace('https://apiv2.shiprocket.in/v1/external', '');
    if (path === '/auth/login') return reply({ token: 'token' });
    fake.shiprocket.push({ path, body });
    if (path.startsWith('/shipments/create/')) {
      const n = ++fake.next;
      return reply({
        status: 1,
        payload: {
          order_id: 7000 + n,
          shipment_id: 8000 + n,
          awb_code: `RET${n}`,
          courier_name: 'Delhivery Reverse',
          label_url: null,
        },
      });
    }
    return reply({ message: 'ok' });
  }
  const path = url.replace('https://api.razorpay.com/v1', '');
  let m = /^\/payments\/(\w+)\/refunds$/.exec(path);
  if (m) return reply({ items: fake.razorpayRefunds.filter((r) => r.payment_id === m![1]) });
  m = /^\/payments\/(\w+)\/refund$/.exec(path);
  if (m) {
    const refund = {
      id: `rfnd_${++fake.next}`,
      payment_id: m[1]!,
      amount: body.amount as number,
      notes: body.notes as object,
      status: 'processed',
    };
    fake.razorpayRefunds.push(refund);
    return reply(refund);
  }
  return reply({}, 404);
}

beforeEach(async () => {
  await resetDatabase();
  resetShiprocketLogin();
  fake.shiprocket = [];
  fake.razorpayRefunds = [];
  fake.next = 0;
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
});
afterEach(() => vi.unstubAllGlobals());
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

/** A shirt in M (bought), L (to swap to) and XL (dearer, so no swap). ₹500 + 5% GST. */
async function shirt() {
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
          { sku: `M-${randomUUID().slice(0, 8)}`, size: 'M', pricePaise: 50_000, stock: 5 },
          { sku: `L-${randomUUID().slice(0, 8)}`, size: 'L', pricePaise: 50_000, stock: 1 },
          { sku: `XL-${randomUUID().slice(0, 8)}`, size: 'XL', pricePaise: 55_000, stock: 5 },
        ],
      },
    },
    include: { variants: true },
  });
  const [m, l, xl] = ['M', 'L', 'XL'].map(
    (size) => product.variants.find((v) => v.size === size)!.id,
  );
  return { m: m!, l: l!, xl: xl! };
}

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

/** A delivered Cash on Delivery order for 2 shirts in M. */
async function deliveredOrder() {
  const sizes = await shirt();
  const customer = await loggedIn('asha@example.com');
  const addressId = (await customer.post('/me/addresses', address).expect(201)).body.data.id;
  await customer.post('/me/cart/items', { variantId: sizes.m, quantity: 2 }).expect(200);
  const quote = (await customer.post('/me/checkout/quote', { paymentMethod: 'COD' }).expect(200))
    .body.data;
  const order = (
    await customer
      .post('/me/orders', {
        addressId,
        paymentMethod: 'COD',
        idempotencyKey: randomUUID(),
        expectedTotalPaise: quote.grandTotalPaise,
      })
      .expect(201)
  ).body.data;
  const boss = await admin();
  await boss
    .post(`/admin/orders/${order.id}/shipments`, {
      mode: 'MANUAL',
      courierName: 'Delhivery',
      awbCode: 'DLV-1001',
    })
    .expect(201);
  await boss.patch(`/admin/orders/${order.id}/status`, { status: 'DELIVERED' }).expect(200);
  const detail = (await customer.get(`/me/orders/${order.id}`).expect(200)).body.data;
  testOutbox.length = 0;
  return { customer, boss, order: detail, sizes, itemId: detail.items[0].id as string };
}

const stockOf = async (id: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;
const subjects = () => testOutbox.map((m) => m.subject);
const courierApp = createApp();

describe('refund amounts', () => {
  it('adds up to exactly what was paid, however the units come back', () => {
    expect([0, 1, 2].map((before) => refundForUnits(1000, 3, before, 1))).toEqual([333, 334, 333]);
    expect(refundForUnits(1000, 3, 0, 3)).toBe(1000);
  });
});

describe('returning for a refund (Cash on Delivery)', () => {
  it('collects the parcel, restocks it and records the bank transfer', async () => {
    const { customer, boss, order, sizes, itemId } = await deliveredOrder();
    expect(order.returnable.items).toEqual([
      {
        orderItemId: itemId,
        quantity: 2,
        sizes: [{ variantId: sizes.l, label: 'L', inStock: true }],
      },
    ]);

    const asked = await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        note: 'Too tight',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(201);
    expect(asked.body.data).toMatchObject({ status: 'RETURN_REQUESTED', returnable: null });
    // Half the line: ₹500 + ₹25 GST. Shipping and the COD fee are kept.
    expect(asked.body.data.returns[0]).toMatchObject({
      status: 'REQUESTED',
      refundAmountPaise: 52_500,
    });
    expect(subjects()).toEqual([expect.stringContaining('return request')]);
    await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(409);

    const returnId = asked.body.data.returns[0].id;
    const approved = await boss
      .post(`/admin/orders/${order.id}/returns/${returnId}/approve`, { pickup: 'SHIPROCKET' })
      .expect(200);
    expect(approved.body.data.shipments.at(-1)).toMatchObject({ type: 'RETURN', awbCode: 'RET1' });
    const booking = fake.shiprocket.find((c) => c.path === '/shipments/create/return-shipment')!;
    expect(booking.body).toMatchObject({
      pickup_pincode: 560001,
      shipping_pincode: 411001,
      shipping_customer_name: 'Watch Returns',
      order_items: [expect.objectContaining({ units: 1, selling_price: 525 })],
    });
    expect(subjects().at(-1)).toContain('approved');

    // The courier collects it.
    await request(courierApp)
      .post('/api/v1/webhooks/courier')
      .set('Content-Type', 'application/json')
      .set('x-api-key', 'test-courier-token')
      .send(JSON.stringify({ awb: 'RET1', current_status: 'PICKED UP' }))
      .expect(200);
    let seen = (await boss.get(`/admin/orders/${order.id}`).expect(200)).body.data;
    expect(seen.status).toBe('RETURN_REQUESTED');
    expect(seen.returns[0].status).toBe('PICKED_UP');

    const before = await stockOf(sizes.m);
    const returnItemId = seen.returns[0].items[0].id;
    seen = (
      await boss
        .post(`/admin/orders/${order.id}/returns/${returnId}/receive`, {
          items: [{ returnItemId, restock: true }],
        })
        .expect(200)
    ).body.data;
    expect(await stockOf(sizes.m)).toBe(before + 1);
    expect(seen.returns[0]).toMatchObject({
      status: 'RECEIVED',
      refund: { method: 'MANUAL', status: 'PENDING', amountPaise: 52_500 },
    });
    expect(subjects().at(-1)).toContain('Refund of ₹525');

    await boss
      .post(`/admin/orders/${order.id}/returns/${returnId}/refund-sent`, { reference: 'UTR123456' })
      .expect(200);
    await boss
      .post(`/admin/orders/${order.id}/returns/${returnId}/refund-sent`, { reference: 'UTR123456' })
      .expect(409);
    const done = (await customer.get(`/me/orders/${order.id}`).expect(200)).body.data;
    expect(done).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PARTIALLY_REFUNDED' });
    expect(done.returns[0]).toMatchObject({
      status: 'REFUNDED',
      refund: { status: 'PROCESSED', reference: 'UTR123456' },
    });
    expect(subjects().at(-1)).toContain('sent');
    // The other shirt can still go back.
    expect(done.returnable.items[0].quantity).toBe(1);
  });
});

describe('returning a paid-online order', () => {
  it('refunds the card automatically and marks the order returned when everything is back', async () => {
    const { customer, boss, order, itemId } = await deliveredOrder();
    // Make it an online order: paid through Razorpay.
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentMethod: 'RAZORPAY', paymentStatus: 'PAID' },
    });
    await prisma.payment.create({
      data: {
        orderId: order.id,
        razorpayOrderId: 'order_1',
        razorpayPaymentId: 'pay_1',
        amountPaise: order.totalPaise,
        status: 'CAPTURED',
      },
    });

    const asked = await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'DAMAGED',
        items: [{ orderItemId: itemId, quantity: 2 }],
      })
      .expect(201);
    const ret = asked.body.data.returns[0];
    expect(ret.refundAmountPaise).toBe(105_000);
    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/approve`, { pickup: 'CUSTOMER' })
      .expect(200);
    const seen = (
      await boss
        .post(`/admin/orders/${order.id}/returns/${ret.id}/receive`, {
          items: [{ returnItemId: ret.items[0].id, restock: false }],
        })
        .expect(200)
    ).body.data;
    expect(fake.razorpayRefunds).toEqual([
      expect.objectContaining({ payment_id: 'pay_1', amount: 105_000 }),
    ]);
    expect(seen).toMatchObject({ status: 'RETURNED', paymentStatus: 'PARTIALLY_REFUNDED' });
    expect(seen.returns[0]).toMatchObject({
      status: 'REFUNDED',
      refund: { method: 'RAZORPAY', status: 'PROCESSED' },
    });
    expect(seen.history.at(-1).status).toBe('RETURNED');
  });
});

describe('size exchanges', () => {
  it('holds the new size, then sends it once the old one is back', async () => {
    const { customer, boss, order, sizes, itemId } = await deliveredOrder();
    const ask = (exchangeVariantId: string, quantity = 1) =>
      customer.post(`/me/orders/${order.id}/returns`, {
        type: 'EXCHANGE',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity, exchangeVariantId }],
      });
    await ask(sizes.xl).expect(400); // a dearer size is not a swap
    await ask(sizes.l, 2).expect(409); // only one L left
    await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'EXCHANGE',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(400);
    const asked = (await ask(sizes.l).expect(201)).body.data;
    expect(await stockOf(sizes.l)).toBe(0);
    const ret = asked.returns[0];
    expect(ret.items[0].exchangeLabel).toBe('L');

    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/approve`, { pickup: 'CUSTOMER' })
      .expect(200);
    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/ship`, {
        mode: 'MANUAL',
        courierName: 'Delhivery',
        awbCode: 'DLV-2002',
      })
      .expect(409); // not back yet
    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/receive`, {
        items: [{ returnItemId: ret.items[0].id, restock: true }],
      })
      .expect(200);
    const sent = (
      await boss
        .post(`/admin/orders/${order.id}/returns/${ret.id}/ship`, { mode: 'SHIPROCKET' })
        .expect(201)
    ).body.data;
    expect(sent).toMatchObject({ status: 'DELIVERED' });
    expect(sent.returns[0].status).toBe('EXCHANGED');
    expect(sent.refunds).toEqual([]);
    const booking = fake.shiprocket.find((c) => c.path === '/shipments/create/forward-shipment')!;
    expect(booking.body).toMatchObject({ payment_method: 'Prepaid', shipping_charges: 0 });
    expect(await stockOf(sizes.l)).toBe(0); // the held one left in the parcel
    expect(await stockOf(sizes.m)).toBe(4); // 5 − 2 sold + 1 back

    const seen = (await customer.get(`/me/orders/${order.id}`).expect(200)).body.data;
    expect(seen.shipments.map((s: { type: string }) => s.type)).toEqual(['FORWARD', 'FORWARD']);
    expect(subjects().at(-1)).toContain('replacement');
  });

  it('gives the held size back when the customer withdraws, or the shop refuses', async () => {
    const { customer, boss, order, sizes, itemId } = await deliveredOrder();
    const ask = () =>
      customer
        .post(`/me/orders/${order.id}/returns`, {
          type: 'EXCHANGE',
          reason: 'SIZE',
          items: [{ orderItemId: itemId, quantity: 1, exchangeVariantId: sizes.l }],
        })
        .expect(201);

    let ret = (await ask()).body.data.returns.at(-1);
    const back = await customer.post(`/me/orders/${order.id}/returns/${ret.id}/cancel`).expect(200);
    expect(back.body.data).toMatchObject({ status: 'DELIVERED' });
    expect(back.body.data.returns[0].status).toBe('CANCELLED');
    expect(await stockOf(sizes.l)).toBe(1);

    ret = (await ask()).body.data.returns.at(-1);
    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/approve`, { pickup: 'SHIPROCKET' })
      .expect(200);
    await customer.post(`/me/orders/${order.id}/returns/${ret.id}/cancel`).expect(409);
    await boss
      .post(`/admin/orders/${order.id}/returns/${ret.id}/reject`, { note: 'x' })
      .expect(400);
    const refused = (
      await boss
        .post(`/admin/orders/${order.id}/returns/${ret.id}/reject`, {
          note: 'The tags were removed.',
        })
        .expect(200)
    ).body.data;
    expect(refused.status).toBe('DELIVERED');
    expect(refused.returns.at(-1)).toMatchObject({
      status: 'REJECTED',
      adminNote: 'The tags were removed.',
    });
    expect(refused.shipments.at(-1)).toMatchObject({ type: 'RETURN', status: 'CANCELLED' });
    expect(fake.shiprocket.at(-1)).toMatchObject({
      path: '/orders/cancel/shipment/awbs',
      body: { awbs: ['RET1'] },
    });
    expect(await stockOf(sizes.l)).toBe(1);
    expect(testOutbox.at(-1)!.text).toContain('The tags were removed.');
  });
});

describe('the return window', () => {
  it('closes 7 days after delivery', async () => {
    const { customer, order, itemId } = await deliveredOrder();
    await prisma.order.update({
      where: { id: order.id },
      data: { deliveredAt: new Date(Date.now() - 8 * 24 * 60 * 60_000) },
    });
    expect(
      (await customer.get(`/me/orders/${order.id}`).expect(200)).body.data.returnable,
    ).toBeNull();
    await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(409);
  });

  it("is only for the customer's own delivered orders", async () => {
    const { order, itemId } = await deliveredOrder();
    const stranger = await loggedIn('someone@example.com');
    await stranger
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 1 }],
      })
      .expect(404);
  });
});

describe('admin returns list', () => {
  it('lists requests newest first and filters by status', async () => {
    const { customer, boss, order, itemId } = await deliveredOrder();
    await customer
      .post(`/me/orders/${order.id}/returns`, {
        type: 'REFUND',
        reason: 'SIZE',
        items: [{ orderItemId: itemId, quantity: 2 }],
      })
      .expect(201);
    const res = await boss.get('/admin/returns?status=REQUESTED').expect(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        orderNumber: order.orderNumber,
        customerName: 'Test User',
        itemCount: 2,
        type: 'REFUND',
      }),
    ]);
    expect((await boss.get('/admin/returns?status=REFUNDED').expect(200)).body.data).toEqual([]);
    await customer.get('/admin/returns').expect(403);
  });
});
