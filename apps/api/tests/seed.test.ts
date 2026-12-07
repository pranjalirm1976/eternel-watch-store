import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSamples, PUBLIC_DIR, removeGarments } from '../prisma/samples';
import { seedWatches, WATCHES } from '../prisma/watches';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(async () => {
  await prisma.$disconnect();
});

describe('sample watches', () => {
  it('creates them for sale, with 18% GST, full specifications and a stock history', async () => {
    expect(await seedWatches(prisma)).toBe(WATCHES.length);
    const products = await prisma.product.findMany({ include: { variants: true } });
    expect(products.every((p) => p.status === 'ACTIVE' && p.gstRate === 18 && p.hsnCode)).toBe(
      true,
    );
    const variants = products.flatMap((p) => p.variants);
    expect(variants.every((v) => v.stock > 0 && v.colorId && /^\d+ mm$/.test(v.size!))).toBe(true);
    expect(await prisma.inventoryMovement.count({ where: { reason: 'RESTOCK' } })).toBe(
      variants.length,
    );

    const visitor = await createBrowser();
    const noir = await visitor.get('/products/chronograph-noir').expect(200);
    expect(noir.body.data).toMatchObject({
      brand: 'ÉTERNEL',
      gstRate: 18,
      movement: 'Automatic',
      caseMaterial: 'Black steel',
      strapMaterial: 'Leather',
      crystal: 'Sapphire',
      waterResistanceM: 100,
      warrantyMonths: 60,
    });
  });

  it('links every watch to picture files that exist, never a drawing or a placeholder', async () => {
    await seedWatches(prisma);
    const images = await prisma.productImage.findMany();
    expect(images).toHaveLength(WATCHES.length * 2);
    for (const { url } of images) {
      expect(url).toMatch(/\.webp$/);
      expect(existsSync(join(PUBLIC_DIR, url)), url).toBe(true);
    }
  });

  it('can run again without duplicating or overwriting anything', async () => {
    await seedWatches(prisma);
    await prisma.productVariant.update({
      where: { sku: 'ET-NOIR-42' },
      data: { pricePaise: 123_400 },
    });
    expect(await seedWatches(prisma)).toBe(0);
    expect(await prisma.product.count()).toBe(WATCHES.length);
    const noir = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'ET-NOIR-42' } });
    expect(noir.pricePaise).toBe(123_400);
  });

  it('removes the old sample clothing and its empty categories', async () => {
    await prisma.category.create({
      data: {
        name: 'Hoodies',
        slug: 'hoodies',
        products: {
          create: { title: 'Blossom hoodie', slug: 'blossom-hoodie', description: 'Old sample' },
        },
      },
    });
    await prisma.category.create({ data: { name: 'Straps', slug: 'straps' } });
    expect(await removeGarments(prisma)).toEqual({ deleted: ['Blossom hoodie'], archived: [] });
    expect((await prisma.category.findMany()).map((c) => c.slug)).toEqual(['straps']);
  });

  it('clears the samples and their photos, archiving any that are in an order', async () => {
    await seedWatches(prisma);
    const dir = mkdtempSync(join(tmpdir(), 'samples-'));
    try {
      mkdirSync(join(dir, 'watches/monolith'), { recursive: true });
      writeFileSync(join(dir, 'watches/monolith/main.webp'), 'x');
      writeFileSync(join(dir, 'watches/own-photo.webp'), 'x');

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
        where: { sku: 'KE-TIMBER-42' },
      });
      await browser.post('/me/cart/items', { variantId, quantity: 1 }).expect(200);
      const quote = (await browser.post('/me/checkout/quote', { paymentMethod: 'COD' })).body.data;
      await browser
        .post('/me/orders', {
          addressId,
          paymentMethod: 'COD',
          idempotencyKey: randomUUID(),
          expectedTotalPaise: quote.grandTotalPaise,
        })
        .expect(201);

      const result = await clearSamples(prisma, dir);
      expect(result.archived).toEqual(['Timberline']);
      expect(result.deleted).toHaveLength(WATCHES.length - 1);
      expect(await prisma.category.findMany()).toMatchObject([
        { slug: 'sport-and-outdoor', isActive: false },
      ]);
      expect(await prisma.order.count()).toBe(1);
      expect(existsSync(join(dir, 'watches/monolith'))).toBe(false);
      expect(existsSync(join(dir, 'watches/own-photo.webp'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('watch filters', () => {
  beforeEach(async () => {
    await seedWatches(prisma);
  });
  const slugs = async (query: string) => {
    const visitor = await createBrowser();
    const res = await visitor.get(`/products?limit=50&${query}`).expect(200);
    return (res.body.data as { slug: string }[]).map((p) => p.slug).sort();
  };

  it('filters by movement, case, strap, case size and water resistance, together', async () => {
    expect(await slugs('movement=Hand-wound')).toEqual(['squelette-pocket-watch']);
    expect(await slugs('caseMaterial=Wood')).toEqual(['ebony', 'timberline']);
    expect(await slugs('strapMaterial=Rubber')).toEqual(['fathom-200']);
    expect(await slugs('water=100')).toEqual(['chronograph-noir', 'fathom-200']);
    expect(await slugs('size=40%20mm')).toEqual(['fathom-200', 'meridian-day-date', 'rosee']);
    expect(await slugs('movement=Automatic&strapMaterial=Leather&water=100')).toEqual([
      'chronograph-noir',
    ]);
    expect(await slugs('q=automatic%20rubber')).toEqual(['fathom-200']);
  });

  it('offers only the choices present in the list, and refuses unknown ones', async () => {
    const visitor = await createBrowser();
    const { data } = (await visitor.get('/product-filters?category=sport-and-outdoor').expect(200))
      .body;
    expect(data).toMatchObject({
      brands: ['Kestrane', 'Norvane'],
      movements: ['Automatic', 'Quartz'],
      caseMaterials: ['Steel', 'Wood'],
      strapMaterials: ['Rubber', 'Wood'],
      maxWaterResistanceM: 200,
    });
    await visitor.get('/products?movement=Clockwork').expect(400);
  });
});

describe('specifications in Admin', () => {
  it('saves them, treats empty as not given, and rejects bad values', async () => {
    const boss = await loggedIn('boss@example.com');
    await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
    const { id: categoryId } = await prisma.category.create({
      data: { name: 'Dive', slug: 'dive' },
    });
    const input = {
      title: 'Reef',
      description: 'A watch for the water',
      categoryId,
      gstRate: 18,
      movement: 'Solar',
      caseMaterial: '',
      waterResistanceM: 300,
    };
    const made = await boss.post('/admin/products', input).expect(201);
    expect(made.body.data).toMatchObject({
      movement: 'Solar',
      caseMaterial: null,
      strapMaterial: null,
      waterResistanceM: 300,
      warrantyMonths: null,
    });
    await boss.post('/admin/products', { ...input, movement: 'Clockwork' }).expect(400);
    await boss.post('/admin/products', { ...input, waterResistanceM: -5 }).expect(400);
  });
});
