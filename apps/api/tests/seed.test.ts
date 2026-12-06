import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { HOODIES, hoodieGstRate, seedHoodies } from '../prisma/hoodies';
import { prisma } from '../src/lib/prisma';
import { createBrowser, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(async () => {
  await prisma.$disconnect();
});

describe('hoodie seed', () => {
  it('creates 2 active hoodies with 5 sizes, 30 each, and a stock history', async () => {
    expect(await seedHoodies(prisma)).toBe(2);
    expect(await prisma.product.count({ where: { status: 'ACTIVE' } })).toBe(2);
    const variants = await prisma.productVariant.findMany();
    expect(variants).toHaveLength(10);
    expect(variants.every((v) => v.stock === 30 && v.colorId)).toBe(true);
    expect(await prisma.inventoryMovement.count({ where: { reason: 'RESTOCK' } })).toBe(10);

    // Visible to shoppers, newest (01) first.
    const visitor = await createBrowser();
    const list = await visitor.get('/products?category=hoodies&sort=newest&limit=10').expect(200);
    expect(list.body.data.map((p: { title: string }) => p.title)).toEqual(
      HOODIES.map((h) => h.title),
    );
    const black = await visitor.get('/products/black-oversized-hoodie').expect(200);
    expect(black.body.data.variants.map((v: { size: string }) => v.size)).toEqual(
      expect.arrayContaining(['XS', 'S', 'M', 'L', 'XL']),
    );
    expect(black.body.data.description).toContain('- Dropped shoulders');
  });

  it('can run again without duplicating or overwriting anything', async () => {
    await seedHoodies(prisma);
    await prisma.productVariant.update({
      where: { sku: 'HD-BLACK-M' },
      data: { pricePaise: 123_400 },
    });
    expect(await seedHoodies(prisma)).toBe(0);
    expect(await prisma.product.count()).toBe(2);
    expect(await prisma.productVariant.count()).toBe(10);
    expect(
      (await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'HD-BLACK-M' } })).pricePaise,
    ).toBe(123_400);
  });

  it('uses 18% GST above ₹2,500 and 5% at or below it', async () => {
    expect(hoodieGstRate(250_000)).toBe(5);
    expect(hoodieGstRate(249_900)).toBe(5);
    expect(hoodieGstRate(250_100)).toBe(18);
    await seedHoodies(prisma);
    const black = await prisma.product.findUniqueOrThrow({
      where: { slug: 'black-oversized-hoodie' },
    });
    const blossom = await prisma.product.findUniqueOrThrow({ where: { slug: 'blossom-hoodie' } });
    expect([black.gstRate, blossom.gstRate]).toEqual([5, 18]);
  });
});
