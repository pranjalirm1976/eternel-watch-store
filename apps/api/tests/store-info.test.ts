import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedHoodies } from '../prisma/hoodies';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
  await seedHoodies(prisma);
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe('storefront card fields', () => {
  it('gives each card its colour name and a side photo', async () => {
    const visitor = await createBrowser();
    const list = await visitor.get('/products?category=hoodies&limit=10').expect(200);
    const card = list.body.data.find((p: { slug: string }) => p.slug === 'black-oversized-hoodie');
    expect(card).toMatchObject({ colorName: 'Black' });
    expect(card.sideImageUrl).toContain('placehold.co');
    expect(card.sideImageUrl).not.toBe(card.imageUrl);
    expect(card).not.toHaveProperty('modelUrl');
  });

  it('no longer has 3D model routes', async () => {
    const boss = await loggedIn('boss@example.com');
    await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
    const { id } = await prisma.product.findUniqueOrThrow({
      where: { slug: 'black-oversized-hoodie' },
    });
    await boss.patch(`/admin/products/${id}/model`, { url: null }).expect(404);
    await boss.post('/admin/uploads/model-signature').expect(404);
  });
});

describe('shipping information', () => {
  it('publishes the shipping settings', async () => {
    const visitor = await createBrowser();
    const info = await visitor.get('/store-info').expect(200);
    expect(info.body.data).toMatchObject({
      shippingFeePaise: 4900,
      freeShippingAbovePaise: 99900,
      codFeePaise: 3000,
    });
  });

  it('adds shipping to a small cart and tells how far free shipping is', async () => {
    await prisma.productVariant.update({
      where: { sku: 'HD-BLACK-M' },
      data: { pricePaise: 50_000 },
    });
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-BLACK-M' } });
    const visitor = await createBrowser();
    const items = [{ variantId: variant.id, quantity: 1 }];
    const small = (await visitor.post('/cart/quote', { items }).expect(200)).body.data;
    expect(small.delivery).toEqual({
      shippingPaise: 4900,
      freeShippingAbovePaise: 99900,
      remainingForFreeShippingPaise: 49_900,
      totalWithShippingPaise: small.totalPaise + 4900,
    });

    items[0]!.quantity = 2;
    const big = (await visitor.post('/cart/quote', { items }).expect(200)).body.data;
    expect(big.delivery).toMatchObject({ shippingPaise: 0, remainingForFreeShippingPaise: 0 });

    const empty = (await visitor.post('/cart/quote', { items: [] }).expect(200)).body.data;
    expect(empty.delivery.shippingPaise).toBe(0);
  });
});
