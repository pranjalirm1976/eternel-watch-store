import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { seedWatches } from '../prisma/watches';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
  await seedWatches(prisma);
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
    expect(names(res.body)).toEqual([
      'Chronographs and calendars',
      'Dress watches',
      'Sport and outdoor',
      'Skeleton and pocket',
    ]);
    const [chronographs, dress] = res.body.data;
    expect(chronographs.products).toHaveLength(2);
    expect(chronographs.products[0].slug).toBe('chronograph-noir');
    expect(chronographs.products[0]).toMatchObject({ imageUrl: expect.any(String) });
    expect(dress.products.map((p: { slug: string }) => p.slug)).toEqual(['rosee', 'monolith']);
  });

  it('lets an admin choose and reorder them, and leaves out hidden or empty ones', async () => {
    const boss = await admin();
    const skeleton = await prisma.category.findUniqueOrThrow({
      where: { slug: 'skeleton-and-pocket' },
    });
    const sport = await prisma.category.findUniqueOrThrow({ where: { slug: 'sport-and-outdoor' } });
    await boss
      .patch(`/admin/categories/${skeleton.id}`, {
        name: 'Skeleton',
        sortOrder: 0,
        showOnHome: true,
      })
      .expect(200);
    await boss
      .patch(`/admin/categories/${sport.id}`, { name: 'Sport', sortOrder: 3, showOnHome: false })
      .expect(200);
    await prisma.category.update({ where: { slug: 'dress-watches' }, data: { isActive: false } });
    await prisma.product.updateMany({
      where: { category: { slug: 'chronographs-and-calendars' } },
      data: { status: 'DRAFT' },
    });
    await boss.post('/admin/categories', { name: 'Straps', showOnHome: true }).expect(201);

    const visitor = await createBrowser();
    expect(names((await visitor.get('/home').expect(200)).body)).toEqual(['Skeleton']);
    const listed = (await boss.get('/admin/categories').expect(200)).body.data;
    expect(listed.find((c: { slug: string }) => c.slug === 'straps').showOnHome).toBe(true);
  });

  it('keeps "Show on homepage" off unless an admin ticks it', async () => {
    const boss = await admin();
    const made = await boss.post('/admin/categories', { name: 'Clocks' }).expect(201);
    expect(made.body.data.showOnHome).toBe(false);
  });
});
