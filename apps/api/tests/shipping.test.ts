import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { testOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';
import { resetShiprocketLogin } from '../src/lib/shiprocket';
import { loggedIn, resetDatabase } from './helpers';

const SR = 'https://apiv2.shiprocket.in/v1/external';

/** A pretend Shiprocket, so tests never book a real courier. */
const sr = {
  calls: [] as { path: string; body: Record<string, unknown> | undefined; auth: string | null }[],
  logins: 0,
  next: 100,
  down: false,
  expireNextCall: false,
  tracking: { current_status: 'In Transit', activities: [] as object[] },
};

function fakeFetch(
  url: string,
  init: { method: string; body?: string; headers?: Record<string, string> },
) {
  if (!url.startsWith(SR)) return Promise.resolve(new Response('{}', { status: 404 }));
  if (sr.down) return Promise.reject(new Error('offline'));
  const path = url.slice(SR.length);
  const body = init.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
  const auth = init.headers?.Authorization ?? null;
  const reply = (data: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(data), { status }));

  if (path === '/auth/login') {
    sr.logins++;
    return reply({ token: `token-${sr.logins}` });
  }
  sr.calls.push({ path, body, auth });
  if (sr.expireNextCall) {
    sr.expireNextCall = false;
    return reply({ message: 'Token has expired' }, 401);
  }
  if (path === '/shipments/create/forward-shipment') {
    const n = ++sr.next;
    return reply({
      status: 1,
      payload: {
        order_created: 1,
        awb_generated: 1,
        order_id: 5000 + n,
        shipment_id: 9000 + n,
        awb_code: `AWB${n}`,
        courier_name: 'Xpressbees Surface',
        label_url: `https://labels.example.com/${n}.pdf`,
      },
    });
  }
  if (path === '/orders/cancel/shipment/awbs') {
    return reply({ message: 'Bulk Shipment cancellation is in progress.' });
  }
  if (path.startsWith('/courier/track/awb/')) {
    return reply({
      tracking_data: {
        track_url: 'https://track.example.com/x',
        shipment_track: [{ current_status: sr.tracking.current_status }],
        shipment_track_activities: sr.tracking.activities,
      },
    });
  }
  return reply({ message: 'Not found' }, 404);
}

beforeEach(async () => {
  await resetDatabase();
  testOutbox.length = 0;
  resetShiprocketLogin();
  sr.calls = [];
  sr.logins = 0;
  sr.next = 100;
  sr.down = false;
  sr.expireNextCall = false;
  sr.tracking = { current_status: 'In Transit', activities: [] };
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
  line2: 'Flat 4',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
};

/** A confirmed Cash on Delivery order for 2 shirts at ₹500 each (5% GST). */
async function codOrder(email = 'asha@example.com') {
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
        create: { sku: `LIN-${randomUUID().slice(0, 8)}`, pricePaise: 50_000, stock: 5 },
      },
    },
    include: { variants: true },
  });
  const variantId = product.variants[0]!.id;
  const customer = await loggedIn(email);
  const addressId = (await customer.post('/me/addresses', address).expect(201)).body.data.id;
  await customer.post('/me/cart/items', { variantId, quantity: 2 }).expect(200);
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
  return { customer, order, variantId };
}

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

const courierApp = createApp();
function courierUpdate(body: object, token = 'test-courier-token') {
  return request(courierApp)
    .post('/api/v1/webhooks/courier')
    .set('Content-Type', 'application/json')
    .set('x-api-key', token)
    .send(JSON.stringify(body));
}

const subjects = () => testOutbox.map((m) => m.subject);

describe('sending an order by hand', () => {
  it('records the courier, marks it shipped, tells the customer and refuses a second one', async () => {
    const { customer, order } = await codOrder();
    const boss = await admin();
    await boss
      .post(`/admin/orders/${order.id}/shipments`, {
        mode: 'MANUAL',
        courierName: 'Delhivery',
        awbCode: 'bad code!',
      })
      .expect(400);
    const res = await boss
      .post(`/admin/orders/${order.id}/shipments`, {
        mode: 'MANUAL',
        courierName: 'Delhivery',
        awbCode: 'DLV-123456',
        trackingUrl: 'https://www.delhivery.com/track/package/DLV-123456',
      })
      .expect(201);
    expect(res.body.data).toMatchObject({ status: 'SHIPPED', shipping: { canShip: false } });
    expect(sr.calls).toHaveLength(0);

    const seen = (await customer.get(`/me/orders/${order.id}`).expect(200)).body.data;
    expect(seen.history.map((h: { status: string }) => h.status)).toEqual([
      'CONFIRMED',
      'PROCESSING',
      'SHIPPED',
    ]);
    expect(seen.shipments).toEqual([
      expect.objectContaining({
        type: 'FORWARD',
        courierName: 'Delhivery',
        awbCode: 'DLV-123456',
        trackingUrl: 'https://www.delhivery.com/track/package/DLV-123456',
      }),
    ]);
    expect(seen.shipments[0]).not.toHaveProperty('labelUrl');
    const mail = testOutbox.find((m) => m.subject.includes('has shipped'))!;
    expect(mail.text).toContain('Delhivery');
    expect(mail.text).toContain('DLV-123456');

    await boss
      .post(`/admin/orders/${order.id}/shipments`, {
        mode: 'MANUAL',
        courierName: 'Delhivery',
        awbCode: 'DLV-999999',
      })
      .expect(409);

    // No courier updates for a parcel sent by hand: it follows the admin's steps.
    const done = await boss
      .patch(`/admin/orders/${order.id}/status`, { status: 'DELIVERED' })
      .expect(200);
    expect(done.body.data.shipments[0]).toMatchObject({ status: 'Delivered' });
    expect(done.body.data.shipments[0].deliveredAt).not.toBeNull();
  });
});

describe('Shiprocket', () => {
  it('books the courier with the exact amount to collect, then ships on pickup', async () => {
    const { order } = await codOrder();
    const boss = await admin();
    const res = await boss
      .post(`/admin/orders/${order.id}/shipments`, { mode: 'SHIPROCKET' })
      .expect(201);
    expect(res.body.data.status).toBe('PROCESSING');
    expect(res.body.data.shipments[0]).toMatchObject({
      awbCode: 'AWB101',
      courierName: 'Xpressbees Surface',
      labelUrl: 'https://labels.example.com/101.pdf',
      viaShiprocket: true,
    });

    const booking = sr.calls[0]!;
    expect(booking.auth).toBe('Bearer token-1');
    const total = order.totalPaise / 100;
    expect(booking.body).toMatchObject({
      order_id: `${order.orderNumber}-S1`,
      pickup_location: 'Primary',
      payment_method: 'COD',
      billing_customer_name: 'Asha Rao',
      billing_address_2: 'Flat 4',
      billing_pincode: '560001',
      sub_total: total,
      weight: 1, // 2 items × 0.5 kg
    });
    // Each shirt at what was paid for it: ₹500 + 5% GST.
    expect(booking.body!.order_items).toEqual([
      expect.objectContaining({ units: 2, selling_price: 525, tax: 5 }),
    ]);
    const items = 2 * 525;
    const charges =
      Number(booking.body!.shipping_charges) + Number(booking.body!.transaction_charges);
    expect(items + charges).toBeCloseTo(total, 2);

    // The courier picks it up: Shiprocket tells us, the order ships and the customer hears.
    await courierUpdate({ awb: 'AWB101', current_status: 'IN TRANSIT' }, 'wrong').expect(401);
    const update = {
      awb: 'AWB101',
      current_status: 'PICKED UP',
      scans: [
        {
          date: '2026-12-06 10:00:00',
          activity: 'Picked up',
          location: 'Bengaluru',
          'sr-status-label': 'PICKED UP',
        },
      ],
    };
    await courierUpdate(update).expect(200);
    await courierUpdate(update).expect(200); // Shiprocket repeats itself sometimes
    let admin_view = (await boss.get(`/admin/orders/${order.id}`).expect(200)).body.data;
    expect(admin_view.status).toBe('SHIPPED');
    expect(admin_view.shipments[0].events).toHaveLength(1);
    expect(admin_view.shipments[0].events[0]).toMatchObject({
      status: 'PICKED UP',
      location: 'Bengaluru',
      at: '2026-12-06T04:30:00.000Z',
    });
    expect(subjects().filter((s) => s.includes('has shipped'))).toHaveLength(1);

    // Delivered, without us ever hearing "out for delivery": both steps are recorded, COD is paid.
    await courierUpdate({ awb: 'AWB101', current_status: 'DELIVERED' }).expect(200);
    admin_view = (await boss.get(`/admin/orders/${order.id}`).expect(200)).body.data;
    expect(admin_view).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
    expect(admin_view.history.map((h: { status: string }) => h.status)).toEqual([
      'CONFIRMED',
      'PROCESSING',
      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);
    expect(subjects().filter((s) => s.includes('delivered'))).toHaveLength(1);

    // Late or unknown updates change nothing and are still accepted.
    await courierUpdate({ awb: 'AWB101', current_status: 'IN TRANSIT' }).expect(200);
    await courierUpdate({ awb: 'NOPE', current_status: 'DELIVERED' }).expect(200);
    expect((await boss.get(`/admin/orders/${order.id}`).expect(200)).body.data.status).toBe(
      'DELIVERED',
    );
  });

  it('refreshes tracking on request, logging in again when the token has expired', async () => {
    const { order } = await codOrder();
    const boss = await admin();
    const sent = (
      await boss.post(`/admin/orders/${order.id}/shipments`, { mode: 'SHIPROCKET' }).expect(201)
    ).body.data;
    sr.tracking = {
      current_status: 'OUT FOR DELIVERY',
      activities: [
        {
          date: '2026-12-07 08:57:00',
          activity: 'Out for Delivery',
          location: 'Bengaluru Hub',
          'sr-status-label': 'OUT FOR DELIVERY',
        },
      ],
    };
    sr.expireNextCall = true;
    const res = await boss
      .post(`/admin/orders/${order.id}/shipments/${sent.shipments[0].id}/refresh`)
      .expect(200);
    expect(res.body.data.status).toBe('OUT_FOR_DELIVERY');
    expect(res.body.data.shipments[0]).toMatchObject({
      status: 'OUT FOR DELIVERY',
      trackingUrl: 'https://track.example.com/x',
    });
    expect(sr.logins).toBe(2);
    expect(subjects().some((s) => s.includes('out for delivery'))).toBe(true);
    expect(testOutbox.find((m) => m.subject.includes('out for delivery'))!.text).toContain(
      'Cash on Delivery',
    );
  });

  it('calls off the courier when a packed order is cancelled, and refuses if it cannot', async () => {
    const { order, variantId } = await codOrder();
    const boss = await admin();
    await boss.post(`/admin/orders/${order.id}/shipments`, { mode: 'SHIPROCKET' }).expect(201);

    sr.down = true;
    await boss.patch(`/admin/orders/${order.id}/status`, { status: 'CANCELLED' }).expect(502);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'PROCESSING',
    );

    sr.down = false;
    const res = await boss
      .patch(`/admin/orders/${order.id}/status`, { status: 'CANCELLED' })
      .expect(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(sr.calls.at(-1)).toMatchObject({
      path: '/orders/cancel/shipment/awbs',
      body: { awbs: ['AWB101'] },
    });
    expect(res.body.data.shipments[0].status).toBe('CANCELLED');
    expect(
      (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock,
    ).toBe(5);
    expect(res.body.data.shipping.canShip).toBe(false);
  });

  it('shows Shiprocket errors to the admin and books nothing', async () => {
    const { order } = await codOrder();
    const boss = await admin();
    sr.down = true;
    const res = await boss
      .post(`/admin/orders/${order.id}/shipments`, { mode: 'SHIPROCKET' })
      .expect(502);
    expect(res.body.error.message).toMatch(/shipping service/);
    expect(await prisma.shipment.count()).toBe(0);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'CONFIRMED',
    );
  });
});

describe('admin status changes', () => {
  it('emails the customer when an order is marked shipped by hand', async () => {
    const { order } = await codOrder();
    const boss = await admin();
    await boss.patch(`/admin/orders/${order.id}/status`, { status: 'PROCESSING' }).expect(200);
    await boss.patch(`/admin/orders/${order.id}/status`, { status: 'SHIPPED' }).expect(200);
    expect(subjects().filter((s) => s.includes('has shipped'))).toHaveLength(1);
    await boss.patch(`/admin/orders/${order.id}/status`, { status: 'DELIVERED' }).expect(200);
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(saved).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
    expect(saved.deliveredAt).not.toBeNull();
  });
});
