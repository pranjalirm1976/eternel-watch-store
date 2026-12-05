import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attachDummyAssets, clearDummy } from '../prisma/dummy';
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
  put('models/dummy-procedural-track-hoodie.glb');
  put('models/real-model.glb');
  put('dummy/track-hoodie/front.jpg');
  put('dummy/track-hoodie/back.png');
  put('dummy/track-hoodie/side.jpg');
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

describe('dummy assets', () => {
  it('attaches the photos and model that exist, once, and shows them in the shop', async () => {
    expect(await attachDummyAssets(prisma, dir)).toEqual({ photos: 3, models: 1 });
    const product = await track();
    expect(product.modelUrl).toBe('/models/dummy-procedural-track-hoodie.glb');
    expect(product.images.map((i) => i.url)).toEqual([
      '/dummy/track-hoodie/front.jpg',
      '/dummy/track-hoodie/side.jpg',
      '/dummy/track-hoodie/back.png',
    ]);
    expect(product.images.every((i) => i.colorId && i.alt?.includes('dummy photo'))).toBe(true);
    expect(await attachDummyAssets(prisma, dir)).toEqual({ photos: 0, models: 0 });

    const visitor = await createBrowser();
    const shown = (await visitor.get('/products/track-hoodie')).body.data;
    expect(shown.modelUrl).toBe('/models/dummy-procedural-track-hoodie.glb');
    // Hoodies whose model file is missing keep showing photos only.
    expect((await visitor.get('/products/flame-hoodie')).body.data.modelUrl).toBeNull();
  });

  it('never replaces a photo or model added through Admin', async () => {
    const { id } = await track();
    const real = 'https://res.cloudinary.com/demo/raw/upload/v1/real.glb';
    await prisma.product.update({ where: { id }, data: { modelUrl: real } });
    await prisma.productImage.create({
      data: { productId: id, publicId: '', url: 'https://example.com/real.jpg', position: 5 },
    });
    expect(await attachDummyAssets(prisma, dir)).toEqual({ photos: 0, models: 0 });
    expect((await track()).modelUrl).toBe(real);
  });

  it('clears dummy products and files, archiving any that are in an order', async () => {
    await attachDummyAssets(prisma, dir);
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
    expect(existsSync(join(dir, 'models/dummy-procedural-track-hoodie.glb'))).toBe(false);
    expect(existsSync(join(dir, 'models/real-model.glb'))).toBe(true);
  });
});
