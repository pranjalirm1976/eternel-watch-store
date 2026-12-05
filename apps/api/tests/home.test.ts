import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedExtraRanges } from '../prisma/dummy-catalog';
import { seedHoodies } from '../prisma/hoodies';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
  await seedHoodies(prisma);
  await seedExtraRanges(prisma);
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

const names = (body: { data: { category: { name: string } }[] }) =>
  body.data.map((s) => s.category.name);

describe('homepage slides', () => {
  it('shows the categories ticked for the homepage, in sort order, newest first', async () => {
    const visitor = await createBrowser();
    const res = await visitor.get('/home').expect(200);
    expect(names(res.body)).toEqual(['Hoodies', 'Jeans', 'Shirts', 'Jackets']);
    const [hoodies, jeans] = res.body.data;
    expect(hoodies.products).toHaveLength(9);
    expect(hoodies.products[0].slug).toBe('flame-hoodie');
    expect(hoodies.products[0]).toMatchObject({ imageUrl: expect.any(String) });
    expect(jeans.products.map((p: { slug: string }) => p.slug)).toEqual([
      'straight-indigo-jeans',
      'washed-black-jeans',
      'grey-wash-jeans',
    ]);
  });

  it('lets an admin choose and reorder them, and leaves out hidden or empty ones', async () => {
    const boss = await admin();
    const jackets = await prisma.category.findUniqueOrThrow({ where: { slug: 'jackets' } });
    const shirts = await prisma.category.findUniqueOrThrow({ where: { slug: 'shirts' } });
    await boss
      .patch(`/admin/categories/${jackets.id}`, { name: 'Jackets', sortOrder: 0, showOnHome: true })
      .expect(200);
    await boss
      .patch(`/admin/categories/${shirts.id}`, { name: 'Shirts', sortOrder: 3, showOnHome: false })
      .expect(200);
    await prisma.category.update({ where: { slug: 'jeans' }, data: { isActive: false } });
    await prisma.product.updateMany({
      where: { category: { slug: 'hoodies' } },
      data: { status: 'DRAFT' },
    });
    await boss.post('/admin/categories', { name: 'Caps', showOnHome: true }).expect(201);

    const visitor = await createBrowser();
    expect(names((await visitor.get('/home').expect(200)).body)).toEqual(['Jackets']);
    const listed = (await boss.get('/admin/categories').expect(200)).body.data;
    expect(listed.find((c: { slug: string }) => c.slug === 'caps').showOnHome).toBe(true);
  });

  it('keeps "Show on homepage" off unless an admin ticks it', async () => {
    const boss = await admin();
    const made = await boss.post('/admin/categories', { name: 'Socks' }).expect(201);
    expect(made.body.data.showOnHome).toBe(false);
  });
});
