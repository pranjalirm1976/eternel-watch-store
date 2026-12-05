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

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

const star = () => prisma.product.findUniqueOrThrow({ where: { slug: 'star-hoodie' } });
const GLB = 'https://res.cloudinary.com/demo/raw/upload/v1/shop/models/star.glb';

describe('3D models', () => {
  it('lets an admin add, list and remove a .glb link, and shows it to shoppers', async () => {
    const boss = await admin();
    const { id } = await star();
    const url = `/admin/products/${id}/model`;
    await boss.patch(url, { url: 'http://example.com/star.glb' }).expect(400);
    await boss.patch(url, { url: 'https://example.com/star.png' }).expect(400);
    await boss.patch(url, { url: 'https://example.com/starglb' }).expect(400);
    await boss.patch(url, { url: 'https://example.com/star.png?f=.glb' }).expect(400);
    const saved = await boss.patch(url, { url: GLB }).expect(200);
    expect(saved.body.data.modelUrl).toBe(GLB);

    const missing = await boss.get('/admin/products?missingModel=true&limit=50').expect(200);
    expect(missing.body.data).toHaveLength(9);
    const all = await boss.get('/admin/products?limit=50').expect(200);
    const row = all.body.data.find((p: { id: string }) => p.id === id);
    expect(row.hasModel).toBe(true);

    const visitor = await createBrowser();
    expect((await visitor.get('/products/star-hoodie')).body.data.modelUrl).toBe(GLB);
    const list = await visitor.get('/products?category=hoodies&limit=10').expect(200);
    const card = list.body.data.find((p: { slug: string }) => p.slug === 'star-hoodie');
    expect(card).toMatchObject({ modelUrl: GLB, colorName: 'Washed black' });
    expect(card.sideImageUrl).toContain('placehold.co');
    expect(card.sideImageUrl).not.toBe(card.imageUrl);

    await boss.patch(url, { url: null }).expect(200);
    expect((await star()).modelUrl).toBeNull();
  });

  it('keeps model changes to admins, and signs model uploads without the secret', async () => {
    const shopper = await loggedIn('asha@example.com');
    const { id } = await star();
    await shopper.patch(`/admin/products/${id}/model`, { url: GLB }).expect(403);

    const boss = await admin();
    const signed = (await boss.post('/admin/uploads/model-signature').expect(200)).body.data;
    expect(signed.uploadUrl).toMatch(/\/raw\/upload$/);
    expect(signed.fields.folder).toBe('shop/models');
    expect(signed.fields.signature).toMatch(/^[0-9a-f]{40}$/);
    expect(JSON.stringify(signed)).not.toContain('test-cloudinary-secret');
  });
});

describe('shipping information', () => {
  it('publishes the shipping settings', async () => {
    const visitor = await createBrowser();
    const info = await visitor.get('/store-info').expect(200);
    expect(info.body.data).toEqual({
      shippingFeePaise: 4900,
      freeShippingAbovePaise: 99900,
      codFeePaise: 3000,
    });
  });

  it('adds shipping to a small cart and tells how far free shipping is', async () => {
    await prisma.productVariant.update({
      where: { sku: 'HD-STAR-M' },
      data: { pricePaise: 50_000 },
    });
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-STAR-M' } });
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
