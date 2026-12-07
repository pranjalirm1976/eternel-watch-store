import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';
import { expireUnpaidOrders } from '../src/modules/orders/payment.service';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

const sign = (data: string, secret: string) =>
  createHmac('sha256', secret).update(data).digest('hex');

/** A pretend Razorpay, so tests never touch the internet. */
const fake = {
  payments: new Map<string, { id: string; order_id: string; amount: number; status: string }>(),
  refunds: [] as { id: string; payment_id: string; amount: number; notes: object }[],
  down: false,
  next: 0,
};

function fakeFetch(url: string, init: { method: string; body?: string }) {
  if (fake.down) return Promise.reject(new Error('offline'));
  const path = url.replace('https://api.razorpay.com/v1', '');
  const body = init.body ? JSON.parse(init.body) : undefined;
  const reply = (data: unknown) => Promise.resolve(new Response(JSON.stringify(data)));
  const payment = (id: string) => ({ ...fake.payments.get(id)!, currency: 'INR' });

  if (path === '/orders') return reply({ id: `order_${++fake.next}` });
  let m = /^\/orders\/(\w+)\/payments$/.exec(path);
  if (m) {
    const items = [...fake.payments.values()].filter((p) => p.order_id === m![1]);
    return reply({ items: items.map((p) => payment(p.id)) });
  }
  m = /^\/payments\/(\w+)\/refunds$/.exec(path);
  if (m) return reply({ items: fake.refunds.filter((r) => r.payment_id === m![1]) });
  m = /^\/payments\/(\w+)\/refund$/.exec(path);
  if (m) {
    const refund = { id: `rfnd_${++fake.next}`, payment_id: m[1]!, ...body, status: 'processed' };
    fake.refunds.push(refund);
    return reply(refund);
  }
  m = /^\/payments\/(\w+)$/.exec(path);
  if (m) return reply(payment(m[1]!));
  return Promise.resolve(new Response('{}', { status: 404 }));
}

beforeEach(async () => {
  await resetDatabase();
  fake.payments.clear();
  fake.refunds = [];
  fake.down = false;
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
});
afterEach(() => {
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function variant(stock = 5, price = 50_000) {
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
      status: 'ACTIVE',
      gstRate: 5,
      categoryId: category.id,
      variants: { create: { sku: `SKU-${n}`, pricePaise: price, stock } },
    },
    include: { variants: true },
  });
  return product.variants[0]!.id;
}

const address = {
  fullName: 'Asha Rao',
  phone: '9876543210',
  line1: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
};

/** A logged-in customer with one item in the cart, ready to place an order. */
async function shopper(email: string, variantId: string, method: 'COD' | 'RAZORPAY', quantity = 1) {
  const browser = await loggedIn(email);
  const addressId = (await browser.post('/me/addresses', address).expect(201)).body.data.id;
  await browser.post('/me/cart/items', { variantId, quantity }).expect(200);
  const quote = (await browser.post('/me/checkout/quote', { paymentMethod: method }).expect(200))
    .body.data;
  const body = {
    addressId,
    paymentMethod: method,
    idempotencyKey: randomUUID(),
    expectedTotalPaise: quote.grandTotalPaise as number,
  };
  return { browser, quote, body, place: () => browser.post('/me/orders', body) };
}

const stockOf = async (id: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

/** Simulates the customer paying in Razorpay's window. */
function pay(razorpayOrderId: string, amount: number, id = `pay_${++fake.next}`) {
  fake.payments.set(id, { id, order_id: razorpayOrderId, amount, status: 'captured' });
  return {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: id,
    razorpay_signature: sign(`${razorpayOrderId}|${id}`, 'test-key-secret'),
  };
}

async function webhook(event: string, entity: object, eventId: string = randomUUID()) {
  const visitor = await createBrowser();
  const raw = JSON.stringify({ event, payload: { payment: { entity } } });
  return request(visitor.app)
    .post('/api/v1/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-event-id', eventId)
    .set('x-razorpay-signature', sign(raw, 'test-webhook-secret'))
    .send(raw);
}

describe('Cash on Delivery', () => {
  it('adds charges, takes stock, empties the cart and ignores a double click', async () => {
    const id = await variant();
    const { browser, quote, place } = await shopper('asha@example.com', id, 'COD', 1);
    // ₹500 + 5% GST + ₹49 shipping + ₹30 COD
    expect(quote).toMatchObject({ shippingPaise: 4900, codFeePaise: 3000, grandTotalPaise: 60400 });

    const [a, b] = await Promise.all([place(), place()]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.data.id).toBe(b.body.data.id);
    expect(a.body.data).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PENDING' });
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf(id)).toBe(4);
    expect((await browser.get('/me/cart')).body.data.lines).toEqual([]);
    expect(testOutbox.at(-1)?.subject).toContain('confirmed');
  });

  it('ships free from ₹999 and refuses a total the customer did not see', async () => {
    const id = await variant(5, 100_000);
    const { quote, browser, body } = await shopper('asha@example.com', id, 'COD');
    expect(quote.shippingPaise).toBe(0);
    await browser.post('/me/orders', { ...body, expectedTotalPaise: 1 }).expect(409);
    await prisma.productVariant.update({ where: { id }, data: { pricePaise: 200_000 } });
    await browser.post('/me/orders', body).expect(409);
    expect(await stockOf(id)).toBe(5);
  });

  it('is refused above the limit, even if the browser asks anyway', async () => {
    const id = await variant(5, 5_000_000); // ₹50,000 before GST
    const { quote, browser, body, place } = await shopper('asha@example.com', id, 'COD');
    expect(quote).toMatchObject({ codAvailable: false, codMaxPaise: 5_000_000 });
    expect((await place().expect(409)).body.error.code).toBe('COD_LIMIT');
    expect(await stockOf(id)).toBe(5);

    const online = (await browser.post('/me/checkout/quote', { paymentMethod: 'RAZORPAY' })).body
      .data;
    await browser
      .post('/me/orders', {
        ...body,
        paymentMethod: 'RAZORPAY',
        expectedTotalPaise: online.grandTotalPaise,
      })
      .expect(201);
  });

  it('never sells the last item twice', async () => {
    const id = await variant(1);
    const asha = await shopper('asha@example.com', id, 'COD');
    const ravi = await shopper('ravi@example.com', id, 'COD');
    const results = await Promise.all([asha.place(), ravi.place()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stockOf(id)).toBe(0);
  });

  it('counts a coupon once and gives it back on cancel', async () => {
    await prisma.coupon.create({
      data: { code: 'ONE', type: 'FIXED', value: 5000, usageLimit: 1 },
    });
    const id = await variant();
    const asha = await shopper('asha@example.com', id, 'COD');
    await asha.browser.post('/me/cart/coupon', { code: 'ONE' }).expect(200);
    const quote = (await asha.browser.post('/me/checkout/quote', { paymentMethod: 'COD' })).body
      .data;
    const order = (
      await asha.browser
        .post('/me/orders', { ...asha.body, expectedTotalPaise: quote.grandTotalPaise })
        .expect(201)
    ).body.data;
    const used = async () =>
      (await prisma.coupon.findUniqueOrThrow({ where: { code: 'ONE' } })).usedCount;
    expect(await used()).toBe(1);

    const ravi = await shopper('ravi@example.com', id, 'COD');
    await ravi.browser.post('/me/cart/coupon', { code: 'ONE' }).expect(400);
    await ravi.browser.get(`/me/orders/${order.id}`).expect(404);
    await ravi.browser.post(`/me/orders/${order.id}/cancel`).expect(404);

    await asha.browser
      .post(`/me/orders/${order.id}/cancel`, { reason: 'Changed my mind' })
      .expect(200);
    expect(await used()).toBe(0);
    expect(await stockOf(id)).toBe(5);
    await asha.browser.post(`/me/orders/${order.id}/cancel`).expect(409);
    expect(await stockOf(id)).toBe(5);
  });

  it('moves through the admin steps in order and is paid on delivery', async () => {
    const id = await variant();
    const asha = await shopper('asha@example.com', id, 'COD');
    const order = (await asha.place().expect(201)).body.data;
    await asha.browser.patch(`/admin/orders/${order.id}/status`, { status: 'SHIPPED' }).expect(403);
    const boss = await admin();
    const url = `/admin/orders/${order.id}/status`;
    await boss.patch(url, { status: 'DELIVERED' }).expect(409);
    await boss.patch(url, { status: 'PROCESSING' }).expect(200);
    await boss.patch(url, { status: 'SHIPPED' }).expect(200);
    await boss.patch(url, { status: 'CANCELLED' }).expect(409);
    const done = await boss.patch(url, { status: 'DELIVERED' }).expect(200);
    expect(done.body.data).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
  });
});

describe('online payment', () => {
  async function pending() {
    const id = await variant();
    const asha = await shopper('asha@example.com', id, 'RAZORPAY');
    const order = (await asha.place().expect(201)).body.data;
    expect(order).toMatchObject({ status: 'PENDING_PAYMENT', codFeePaise: 0 });
    return { id, asha, order, rzp: order.payment.razorpayOrderId as string };
  }

  it('confirms only with a genuine signature, and keeps the cart until then', async () => {
    const { asha, order, rzp } = await pending();
    expect((await asha.browser.get('/me/cart')).body.data.lines).toHaveLength(1);
    const proof = pay(rzp, order.totalPaise);
    const url = `/me/orders/${order.id}/verify`;
    await asha.browser.post(url, { ...proof, razorpay_signature: 'forged' }).expect(400);
    const paid = await asha.browser.post(url, proof).expect(200);
    expect(paid.body.data).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID' });
    await asha.browser.post(url, proof).expect(200);
    expect(await prisma.payment.count()).toBe(1);
    expect((await asha.browser.get('/me/cart')).body.data.lines).toEqual([]);
  });

  it('accepts signed webhooks once and rejects forged ones', async () => {
    const { order, rzp, id } = await pending();
    const entity = { id: 'pay_hook', order_id: rzp, amount: order.totalPaise, currency: 'INR' };
    const visitor = await createBrowser();
    await request(visitor.app)
      .post('/api/v1/webhooks/razorpay')
      .set('x-razorpay-signature', 'nope')
      .send({ event: 'payment.captured' })
      .expect(401);
    expect((await webhook('payment.captured', entity, 'evt_1')).status).toBe(200);
    expect((await webhook('payment.captured', entity, 'evt_1')).status).toBe(200);
    expect((await webhook('order.paid', entity, 'evt_2')).status).toBe(200);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: 'CONFIRMED',
    });
    expect(await prisma.payment.count()).toBe(1);
    expect(await prisma.refund.count()).toBe(0);
    expect(await stockOf(id)).toBe(4);
  });

  it('releases stock when unpaid, but not if money did arrive', async () => {
    const { order, id } = await pending();
    const overdue = () =>
      prisma.order.updateMany({ data: { reservedUntil: new Date(Date.now() - 1000) } });
    await overdue();
    fake.down = true;
    await expireUnpaidOrders(); // can't ask Razorpay, so must not guess
    expect(await stockOf(id)).toBe(4);
    fake.down = false;
    await expireUnpaidOrders();
    expect(await stockOf(id)).toBe(5);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: 'EXPIRED',
    });
  });

  it('confirms instead of expiring when the browser never reported the payment', async () => {
    const { order, rzp, id } = await pending();
    pay(rzp, order.totalPaise);
    await prisma.order.updateMany({ data: { reservedUntil: new Date(Date.now() - 1000) } });
    await expireUnpaidOrders();
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: 'CONFIRMED',
    });
    expect(await stockOf(id)).toBe(4);
  });

  it('refunds money that arrives after the order closed', async () => {
    const { asha, order, rzp } = await pending();
    await asha.browser.post(`/me/orders/${order.id}/cancel`).expect(200);
    const late = { id: 'pay_late', order_id: rzp, amount: order.totalPaise, currency: 'INR' };
    expect((await webhook('payment.captured', late)).status).toBe(200);
    expect(fake.refunds).toHaveLength(1);
    expect(await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: 'CANCELLED',
      paymentStatus: 'REFUNDED',
    });
  });

  it('refunds a cancelled paid order, and can retry a failed refund without doubling', async () => {
    const { asha, order, rzp } = await pending();
    await asha.browser
      .post(`/me/orders/${order.id}/verify`, pay(rzp, order.totalPaise))
      .expect(200);
    fake.down = true;
    const cancelled = await asha.browser.post(`/me/orders/${order.id}/cancel`).expect(200);
    expect(cancelled.body.data).toMatchObject({ status: 'CANCELLED', paymentStatus: 'PAID' });
    fake.down = false;

    const boss = await admin();
    const detail = (await boss.get(`/admin/orders/${order.id}`)).body.data;
    expect(detail.refunds[0].status).toBe('FAILED');
    const url = `/admin/orders/${order.id}/refunds/${detail.refunds[0].id}/retry`;
    const retried = await boss.post(url).expect(200);
    expect(retried.body.data).toMatchObject({ paymentStatus: 'REFUNDED' });
    await boss.post(url).expect(409);
    expect(fake.refunds).toHaveLength(1);
  });
});
