import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { HOODIES, hoodieGstRate, seedHoodies } from '../prisma/hoodies';
import { prisma } from '../src/lib/prisma';
import { createBrowser, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(async () => {
  await prisma.$disconnect();
});

describe('hoodie seed', () => {
  it('creates 10 active hoodies with 5 sizes, 30 each, and a stock history', async () => {
    expect(await seedHoodies(prisma)).toBe(10);
    expect(await prisma.product.count({ where: { status: 'ACTIVE' } })).toBe(10);
    const variants = await prisma.productVariant.findMany();
    expect(variants).toHaveLength(50);
    expect(variants.every((v) => v.stock === 30 && v.colorId)).toBe(true);
    expect(await prisma.inventoryMovement.count({ where: { reason: 'RESTOCK' } })).toBe(50);

    // Visible to shoppers, newest (01) first.
    const visitor = await createBrowser();
    const list = await visitor.get('/products?category=hoodies&sort=newest&limit=10').expect(200);
    expect(list.body.data.map((p: { title: string }) => p.title)).toEqual(
      HOODIES.map((h) => h.title),
    );
    const star = await visitor.get('/products/star-hoodie').expect(200);
    expect(star.body.data.variants.map((v: { size: string }) => v.size)).toEqual(
      expect.arrayContaining(['XS', 'S', 'M', 'L', 'XL']),
    );
    expect(star.body.data.description).toContain('- Rhinestone stars');
  });

  it('can run again without duplicating or overwriting anything', async () => {
    await seedHoodies(prisma);
    await prisma.productVariant.update({
      where: { sku: 'HD-STAR-M' },
      data: { pricePaise: 123_400 },
    });
    expect(await seedHoodies(prisma)).toBe(0);
    expect(await prisma.product.count()).toBe(10);
    expect(await prisma.productVariant.count()).toBe(50);
    expect(
      (await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-STAR-M' } })).pricePaise,
    ).toBe(123_400);
  });

  it('uses 18% GST above ₹2,500 and 5% at or below it', async () => {
    expect(hoodieGstRate(250_000)).toBe(5);
    expect(hoodieGstRate(249_900)).toBe(5);
    expect(hoodieGstRate(250_100)).toBe(18);
    await seedHoodies(prisma);
    const track = await prisma.product.findUniqueOrThrow({ where: { slug: 'track-hoodie' } });
    const moto = await prisma.product.findUniqueOrThrow({ where: { slug: 'moto-zip-hoodie' } });
    expect([track.gstRate, moto.gstRate]).toEqual([5, 18]);
  });
});
