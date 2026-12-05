import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attachDummyPhotos, clearDummy } from '../prisma/dummy';
import { seedExtraRanges } from '../prisma/dummy-catalog';
import { writePlaceholderDrawings } from '../prisma/dummy-placeholders';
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
  put('dummy/flame-hoodie/front.webp');
  put('dummy/flame-hoodie/back.webp');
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
    expect(await attachDummyPhotos(prisma, dir)).toBe(4);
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
    // No side photo: the back photo must not stand in as the side, so only the front is kept.
    const flame = list.body.data.find((p: { slug: string }) => p.slug === 'flame-hoodie');
    expect(flame).toMatchObject({ imageUrl: '/dummy/flame-hoodie/front.webp', sideImageUrl: null });
  });

  it('draws labelled placeholders only for products with no photo, with a real side drawing', async () => {
    // 19 dummy products; Track and Flame have photo files, so the other 17 get drawings.
    expect(writePlaceholderDrawings(dir)).toBe(17);
    expect(existsSync(join(dir, 'dummy/track-hoodie/front.svg'))).toBe(false);
    const front = readFileSync(join(dir, 'dummy/star-hoodie/front.svg'), 'utf8');
    const side = readFileSync(join(dir, 'dummy/star-hoodie/side.svg'), 'utf8');
    expect(front).toContain('PLACEHOLDER');
    expect(side).toContain('PLACEHOLDER');
    expect(side).not.toContain('scale(-1'); // drawn, never a mirrored front
    expect(side).not.toBe(front);
    expect(writePlaceholderDrawings(dir)).toBe(0);

    await attachDummyPhotos(prisma, dir);
    const star = await prisma.product.findUniqueOrThrow({
      where: { slug: 'star-hoodie' },
      include: { images: { orderBy: { position: 'asc' } } },
    });
    expect(star.images.map((i) => [i.url, i.alt])).toEqual([
      ['/dummy/star-hoodie/front.svg', 'Star hoodie, front (placeholder drawing)'],
      ['/dummy/star-hoodie/side.svg', 'Star hoodie, side (placeholder drawing)'],
    ]);
  });

  it('never replaces a photo added through Admin', async () => {
    const { id } = await track();
    await prisma.productImage.create({
      data: { productId: id, publicId: '', url: 'https://example.com/real.jpg', position: 5 },
    });
    // Only Flame's dummy photo is added; Track keeps its photos, including the real one.
    expect(await attachDummyPhotos(prisma, dir)).toBe(1);
    const urls = (await track()).images.map((i) => i.url);
    expect(urls).toHaveLength(3);
    expect(urls).toContain('https://example.com/real.jpg');
    expect(urls.some((u) => u.startsWith('/dummy/'))).toBe(false);
  });

  it('clears dummy products and photos, archiving any that are in an order', async () => {
    await seedExtraRanges(prisma);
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
    expect(result.deleted).toHaveLength(18); // 19 dummy products, one archived
    expect(result.archived).toEqual(['Star hoodie']);
    expect(await prisma.product.count()).toBe(1);
    // Hoodies keeps its archived product; the emptied dummy categories go.
    expect((await prisma.category.findMany()).map((c) => c.slug)).toEqual(['hoodies']);
    expect((await prisma.product.findFirstOrThrow()).status).toBe('ARCHIVED');
    expect(await prisma.order.count()).toBe(1);

    expect(existsSync(join(dir, 'dummy'))).toBe(false);
    expect(existsSync(join(dir, 'real-logo.png'))).toBe(true);
  });
});
