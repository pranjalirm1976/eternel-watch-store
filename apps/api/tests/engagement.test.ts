import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { createBrowser, loggedIn, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function admin() {
  const browser = await loggedIn('boss@example.com');
  await prisma.user.update({ where: { email: 'boss@example.com' }, data: { role: 'ADMIN' } });
  return browser;
}

/** Puts a published product straight into the database. */
async function product(
  title: string,
  variants: { size: string; price: number; stock?: number }[],
  extra: { brand?: string; status?: 'ACTIVE' | 'DRAFT' } = {},
) {
  const category = await prisma.category.upsert({
    where: { slug: 'shirts' },
    create: { name: 'Shirts', slug: 'shirts' },
    update: {},
  });
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return prisma.product.create({
    data: {
      title,
      slug,
      description: `About the ${title}`,
      brand: extra.brand,
      status: extra.status ?? 'ACTIVE',
      categoryId: category.id,
      variants: {
        create: variants.map((v) => ({
          sku: `${slug}-${v.size}`,
          size: v.size,
          pricePaise: v.price,
          stock: v.stock ?? 5,
        })),
      },
    },
  });
}

async function titles(query: string) {
  const visitor = await createBrowser();
  const res = await visitor.get(`/products?${query}`).expect(200);
  return (res.body.data as { title: string }[]).map((p) => p.title);
}

describe('search and filters', () => {
  beforeEach(async () => {
    await product('Linen Shirt', [{ size: 'M', price: 90000 }], { brand: 'Aarna' });
    await product(
      'Cotton Shirt',
      [
        { size: 'M', price: 50000, stock: 0 },
        { size: 'L', price: 120000 },
      ],
      { brand: 'Bodhi' },
    );
    await product('Secret Shirt', [{ size: 'M', price: 100 }], { status: 'DRAFT' });
  });

  it('matches every word, ignores drafts and treats % as plain text', async () => {
    expect(await titles('q=shirt+linen')).toEqual(['Linen Shirt']);
    expect(await titles('q=bodhi')).toEqual(['Cotton Shirt']);
    expect(await titles('q=secret')).toEqual([]);
    expect(await titles('q=%25')).toEqual([]);
    expect(await titles(`q=${encodeURIComponent("' OR 1=1 --")}`)).toEqual([]);
  });

  it('sorts by the price actually shown (in stock first)', async () => {
    // Cotton's cheap variant is sold out, so it shows ₹1200 and sorts after Linen.
    expect(await titles('sort=price_asc')).toEqual(['Linen Shirt', 'Cotton Shirt']);
    expect(await titles('sort=price_desc')).toEqual(['Cotton Shirt', 'Linen Shirt']);
  });

  it('applies size, price and stock to the same variant', async () => {
    expect(await titles('size=m&maxPrice=60000')).toEqual(['Cotton Shirt']);
    expect(await titles('size=M&maxPrice=60000&inStock=true')).toEqual([]);
    expect(await titles('minPrice=100000')).toEqual(['Cotton Shirt']);
    expect(await titles('brand=aarna')).toEqual(['Linen Shirt']);

    const visitor = await createBrowser();
    const res = await visitor.get('/products?size=M&limit=1&page=2').expect(200);
    expect(res.body.meta).toMatchObject({ total: 2, totalPages: 2 });
    const filters = (await visitor.get('/product-filters').expect(200)).body.data;
    expect(filters).toMatchObject({ brands: ['Aarna', 'Bodhi'], sizes: ['L', 'M'], colors: [] });
    await visitor.get('/products?sort=drop_table').expect(400);
  });
});

describe('reviews', () => {
  it('shows only approved reviews and keeps the rating in step', async () => {
    const shirt = await product('Linen Shirt', [{ size: 'M', price: 90000 }]);
    const asha = await loggedIn('asha@example.com');
    const mine = `/me/reviews/${shirt.id}`;
    await asha.patch(mine, { rating: 6 }).expect(400);
    const saved = await asha.patch(mine, { rating: 4, title: 'Good' }).expect(200);
    expect(saved.body.data).toMatchObject({ status: 'PENDING' });

    const visitor = await createBrowser();
    const publicList = async () =>
      (await visitor.get('/products/linen-shirt/reviews').expect(200)).body.data;
    expect((await publicList()).count).toBe(0);

    const boss = await admin();
    const [pending] = (await boss.get('/admin/reviews?status=PENDING').expect(200)).body.data;
    await asha.patch(`/admin/reviews/${pending.id}`, { status: 'APPROVED' }).expect(403);
    await boss.patch(`/admin/reviews/${pending.id}`, { status: 'APPROVED' }).expect(200);

    const approved = await publicList();
    expect(approved).toMatchObject({ average: 4, count: 1 });
    expect(approved.reviews[0]).toMatchObject({ authorName: 'Test', isVerifiedPurchase: false });
    expect(JSON.stringify(approved)).not.toContain('asha@example.com');

    // Editing sends it back for approval.
    await asha.patch(mine, { rating: 1 }).expect(200);
    expect((await publicList()).count).toBe(0);
    expect(await prisma.review.count()).toBe(1);

    await asha.del(mine).expect(200);
    await asha.del(mine).expect(404);
  });

  it('refuses visitors and unpublished products', async () => {
    const draft = await product('Secret Shirt', [{ size: 'M', price: 100 }], { status: 'DRAFT' });
    const visitor = await createBrowser();
    await visitor.patch(`/me/reviews/${draft.id}`, { rating: 5 }).expect(401);
    const asha = await loggedIn('asha@example.com');
    await asha.patch(`/me/reviews/${draft.id}`, { rating: 5 }).expect(404);
  });
});

describe('wishlist', () => {
  it('is private, ignores duplicates and hides unpublished products', async () => {
    const shirt = await product('Linen Shirt', [{ size: 'M', price: 90000 }]);
    const asha = await loggedIn('asha@example.com');
    await asha.post(`/me/wishlist/${shirt.id}`).expect(200);
    await asha.post(`/me/wishlist/${shirt.id}`).expect(200);
    expect((await asha.get('/me/wishlist')).body.data).toHaveLength(1);

    const ravi = await loggedIn('ravi@example.com');
    expect((await ravi.get('/me/wishlist')).body.data).toEqual([]);

    await prisma.product.update({ where: { id: shirt.id }, data: { status: 'ARCHIVED' } });
    expect((await asha.get('/me/wishlist')).body.data).toEqual([]);
    await asha.del(`/me/wishlist/${shirt.id}`).expect(200);
    expect((await asha.get('/me/wishlist/ids')).body.data).toEqual([]);
  });
});
