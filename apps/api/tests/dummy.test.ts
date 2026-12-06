import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attachDummyPhotos, clearDummy, removeRetiredDummy } from '../prisma/dummy';
import { RETIRED_DUMMY_SLUGS, seedExtraRanges } from '../prisma/dummy-catalog';
import { seedHoodies, seedRange } from '../prisma/hoodies';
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
  put('dummy/black-oversized-hoodie/front.jpg');
  put('dummy/black-oversized-hoodie/back.png');
  put('dummy/black-oversized-hoodie/side.jpg');
  put('dummy/blossom-hoodie/front.webp');
  put('dummy/blossom-hoodie/back.webp');
  put('real-logo.png');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
afterAll(async () => {
  await prisma.$disconnect();
});

const black = () =>
  prisma.product.findUniqueOrThrow({
    where: { slug: 'black-oversized-hoodie' },
    include: { images: { orderBy: { position: 'asc' } } },
  });

describe('dummy photos', () => {
  it('attaches the photos that exist, front then side, once, and shows them in the shop', async () => {
    expect(await attachDummyPhotos(prisma, dir)).toBe(4);
    const product = await black();
    expect(product.images.map((i) => i.url)).toEqual([
      '/dummy/black-oversized-hoodie/front.jpg',
      '/dummy/black-oversized-hoodie/side.jpg',
      '/dummy/black-oversized-hoodie/back.png',
    ]);
    expect(product.images.every((i) => i.colorId && i.alt?.includes('dummy photo'))).toBe(true);
    expect(await attachDummyPhotos(prisma, dir)).toBe(0);

    const visitor = await createBrowser();
    const list = await visitor.get('/products?category=hoodies&limit=10').expect(200);
    const card = list.body.data.find((p: { slug: string }) => p.slug === 'black-oversized-hoodie');
    expect(card).toMatchObject({
      imageUrl: '/dummy/black-oversized-hoodie/front.jpg',
      sideImageUrl: '/dummy/black-oversized-hoodie/side.jpg',
    });
    // No side photo: the back photo must not stand in as the side, so only the front is kept.
    const blossom = list.body.data.find((p: { slug: string }) => p.slug === 'blossom-hoodie');
    expect(blossom).toMatchObject({
      imageUrl: '/dummy/blossom-hoodie/front.webp',
      sideImageUrl: null,
    });
  });

  it('uses real photos only: a drawing (.svg) is never attached', async () => {
    put('dummy/blossom-hoodie/side.svg');
    put('dummy/white-oxford-shirt/front.svg');
    await seedExtraRanges(prisma);
    await attachDummyPhotos(prisma, dir);
    const urls = (await prisma.productImage.findMany()).map((i) => i.url);
    expect(urls.some((u) => u.endsWith('.svg'))).toBe(false);
  });

  it('removes the retired drawing-only products, archiving any that are in an order', async () => {
    await seedRange(prisma, {
      name: 'Hoodies',
      slug: 'hoodies',
      sortOrder: 1,
      skuPrefix: 'OLD',
      sizes: ['M'],
      items: [
        {
          code: 'STAR',
          title: 'Star hoodie',
          colour: 'Washed black',
          hex: '#222225',
          pricePaise: 379_900,
          summary: 'Old dummy.',
          features: ['One', 'Two'],
        },
      ],
    });
    expect(RETIRED_DUMMY_SLUGS).toContain('star-hoodie');
    const result = await removeRetiredDummy(prisma);
    expect(result).toEqual({ deleted: ['Star hoodie'], archived: [] });
    expect(await prisma.product.findUnique({ where: { slug: 'star-hoodie' } })).toBeNull();
    expect(await prisma.product.count()).toBe(2); // the current hoodies stay
  });

  it('never replaces a photo added through Admin', async () => {
    const { id } = await black();
    await prisma.productImage.create({
      data: { productId: id, publicId: '', url: 'https://example.com/real.jpg', position: 5 },
    });
    // Only Blossom's dummy photo is added; the black hoodie keeps its photos, including the real one.
    expect(await attachDummyPhotos(prisma, dir)).toBe(1);
    const urls = (await black()).images.map((i) => i.url);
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
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-BLACK-M' } });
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
    expect(result.deleted).toHaveLength(7); // 8 dummy products, one archived
    expect(result.archived).toEqual(['Black oversized hoodie']);
    expect(await prisma.product.count()).toBe(1);
    // Hoodies keeps its archived product; the emptied dummy categories go.
    expect((await prisma.category.findMany()).map((c) => c.slug)).toEqual(['hoodies']);
    expect((await prisma.product.findFirstOrThrow()).status).toBe('ARCHIVED');
    expect(await prisma.order.count()).toBe(1);

    expect(existsSync(join(dir, 'dummy'))).toBe(false);
    expect(existsSync(join(dir, 'real-logo.png'))).toBe(true);
  });
});
