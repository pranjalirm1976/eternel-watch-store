import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Runs before the imports below, so this file's copy of the API is a demo store.
vi.hoisted(() => {
  process.env.DEMO_MODE = 'true';
  process.env.SHIPROCKET_EMAIL = '';
  process.env.SHIPROCKET_PASSWORD = '';
  process.env.SHIPROCKET_PICKUP_LOCATION = '';
});

import { seedWatches } from '../prisma/watches';
import { envSchema } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
  await seedWatches(prisma);
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe('demo store', () => {
  it('tells the storefront to show the notice', async () => {
    const info = await (await createBrowser()).get('/store-info').expect(200);
    expect(info.body.data).toMatchObject({ demo: true, codFeePaise: 0 });
  });

  it('places an order far above ₹50,000 with no payment and no fee, with 18% GST', async () => {
    const browser = await loggedIn('asha@example.com');
    const addressId = (
      await browser.post('/me/addresses', {
        fullName: 'Asha Rao',
        phone: '9876543210',
        line1: '12 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      })
    ).body.data.id;
    const { id: variantId } = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'ET-SQUELETTE-46' },
    });
    await browser.post('/me/cart/items', { variantId, quantity: 2 }).expect(200);
    const quote = (await browser.post('/me/checkout/quote', { paymentMethod: 'COD' })).body.data;
    expect(quote).toMatchObject({
      demo: true,
      codAvailable: true,
      subtotalPaise: 49_000_000,
      taxPaise: 8_820_000,
      codFeePaise: 0,
      grandTotalPaise: 57_820_000,
    });

    const order = { addressId, paymentMethod: 'COD', idempotencyKey: randomUUID() };
    // A demo still never trusts a total sent by the browser.
    await browser.post('/me/orders', { ...order, expectedTotalPaise: 100 }).expect(409);
    const placed = await browser
      .post('/me/orders', { ...order, expectedTotalPaise: quote.grandTotalPaise })
      .expect(201);
    expect(placed.body.data).toMatchObject({
      demo: true,
      status: 'CONFIRMED',
      paymentStatus: 'PENDING',
      totalPaise: 57_820_000,
      payment: null,
    });
  });

  it('refuses to start with a live payment key or a real courier account', () => {
    const problems = (extra: Record<string, string>) =>
      envSchema
        .safeParse({ ...process.env, DEMO_MODE: 'true', ...extra })
        .error?.issues.map((i) => i.path[0]) ?? [];
    expect(problems({ RAZORPAY_KEY_ID: 'rzp_test_abc' })).not.toContain('RAZORPAY_KEY_ID');
    expect(problems({ RAZORPAY_KEY_ID: 'rzp_live_abc' })).toContain('RAZORPAY_KEY_ID');
    expect(problems({ SHIPROCKET_EMAIL: 'x@example.com' })).toContain('SHIPROCKET_EMAIL');
  });
});
