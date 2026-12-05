import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attachDummyPhotos, clearDummy } from '../prisma/dummy';
import { seedHoodies } from '../prisma/hoodies';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

let dir = '';
const put = (path: string) => {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), 'x');
};

beforeEach(async () => {
  await resetDatabase();
  await seedHoodies(prisma);
  dir = mkdtempSync(join(tmpdir(), 'dummy-'));
  put('dummy/track-hoodie/front.jpg');
  put('dummy/track-hoodie/back.png');
  put('dummy/track-hoodie/side.jpg');
  put('real-logo.png');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
afterAll(async () => {
  await prisma.$disconnect();
});

const track = () =>
  prisma.product.findUniqueOrThrow({
    where: { slug: 'track-hoodie' },
    include: { images: { orderBy: { position: 'asc' } } },
  });

describe('dummy photos', () => {
  it('attaches the photos that exist, front then side, once, and shows them in the shop', async () => {
    expect(await attachDummyPhotos(prisma, dir)).toBe(3);
    const product = await track();
    expect(product.images.map((i) => i.url)).toEqual([
      '/dummy/track-hoodie/front.jpg',
      '/dummy/track-hoodie/side.jpg',
      '/dummy/track-hoodie/back.png',
    ]);
    expect(product.images.every((i) => i.colorId && i.alt?.includes('dummy photo'))).toBe(true);
    expect(await attachDummyPhotos(prisma, dir)).toBe(0);

    const visitor = await createBrowser();
    const list = await visitor.get('/products?category=hoodies&limit=10').expect(200);
    const card = list.body.data.find((p: { slug: string }) => p.slug === 'track-hoodie');
    expect(card).toMatchObject({
      imageUrl: '/dummy/track-hoodie/front.jpg',
      sideImageUrl: '/dummy/track-hoodie/side.jpg',
    });
  });

  it('never replaces a photo added through Admin', async () => {
    const { id } = await track();
    await prisma.productImage.create({
      data: { productId: id, publicId: '', url: 'https://example.com/real.jpg', position: 5 },
    });
    expect(await attachDummyPhotos(prisma, dir)).toBe(0);
    expect((await track()).images).toHaveLength(3);
  });

  it('clears dummy products and photos, archiving any that are in an order', async () => {
    await attachDummyPhotos(prisma, dir);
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
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-STAR-M' } });
    await browser.post('/me/cart/items', { variantId: variant.id, quantity: 1 }).expect(200);
    const quote = (await browser.post('/me/checkout/quote', { paymentMethod: 'COD' })).body.data;
    await browser
      .post('/me/orders', {
        addressId,
        paymentMethod: 'COD',
        idempotencyKey: randomUUID(),
        expectedTotalPaise: quote.grandTotalPaise,
      })
      .expect(201);

    const result = await clearDummy(prisma, dir);
    expect(result.deleted).toHaveLength(9);
    expect(result.archived).toEqual(['Star hoodie']);
    expect(await prisma.product.count()).toBe(1);
    expect((await prisma.product.findFirstOrThrow()).status).toBe('ARCHIVED');
    expect(await prisma.order.count()).toBe(1);

    expect(existsSync(join(dir, 'dummy'))).toBe(false);
    expect(existsSync(join(dir, 'real-logo.png'))).toBe(true);
  });
});
