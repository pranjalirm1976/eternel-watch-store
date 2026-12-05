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

type Browser = Awaited<ReturnType<typeof createBrowser>>;

const productBody = (categoryId: string, extra: object = {}) => ({
  title: 'Cotton Shirt',
  description: 'A soft cotton shirt for every day.',
  categoryId,
  gstRate: 5,
  ...extra,
});
const variantBody = (extra: object = {}) => ({
  sku: 'shirt-m',
  size: 'M',
  pricePaise: 49900,
  stock: 3,
  ...extra,
});

async function publishedProduct(boss: Browser) {
  const category = (await boss.post('/admin/categories', { name: 'Shirts' }).expect(201)).body.data;
  const draft = (await boss.post('/admin/products', productBody(category.id)).expect(201)).body
    .data;
  const withVariant = (
    await boss.post(`/admin/products/${draft.id}/variants`, variantBody()).expect(201)
  ).body.data;
  await boss
    .patch(`/admin/products/${draft.id}`, productBody(category.id, { status: 'ACTIVE' }))
    .expect(200);
  return {
    category,
    productId: draft.id as string,
    variantId: withVariant.variants[0].id as string,
  };
}

describe('access', () => {
  it('keeps catalog management away from visitors and customers', async () => {
    const visitor = await createBrowser();
    await visitor.post('/admin/categories', { name: 'Hack' }).expect(401);
    const user = await loggedIn('asha@example.com');
    await user.post('/admin/categories', { name: 'Hack' }).expect(403);
    await user.get('/admin/products').expect(403);
    expect(await prisma.category.count()).toBe(0);
  });
});

describe('categories', () => {
  it('makes unique links, blocks loops and deep nesting, and refuses to delete used ones', async () => {
    const boss = await admin();
    const make = async (name: string, parentId?: string) =>
      (await boss.post('/admin/categories', { name, parentId }).expect(201)).body.data;
    const a = await make("Men's Wear");
    expect(a.slug).toBe('mens-wear');
    expect((await make("Men's Wear")).slug).toBe('mens-wear-2');

    const b = await make('Shirts', a.id);
    const c = await make('Formal', b.id);
    await boss.post('/admin/categories', { name: 'Too deep', parentId: c.id }).expect(400);
    await boss.patch(`/admin/categories/${a.id}`, { name: 'Loop', parentId: c.id }).expect(400);
    await boss.del(`/admin/categories/${a.id}`).expect(409);
    await boss.del(`/admin/categories/${c.id}`).expect(200);
  });

  it('hides everything under a switched-off category', async () => {
    const boss = await admin();
    const { category } = await publishedProduct(boss);
    const visitor = await createBrowser();
    await visitor.get('/products/cotton-shirt').expect(200);

    await boss
      .patch(`/admin/categories/${category.id}`, { name: 'Shirts', isActive: false })
      .expect(200);
    await visitor.get('/products/cotton-shirt').expect(404);
    expect((await visitor.get('/products')).body.data).toEqual([]);
    expect((await visitor.get('/categories')).body.data).toEqual([]);
  });
});

describe('products', () => {
  it('stays hidden until published, and needs a variant to be published', async () => {
    const boss = await admin();
    const category = (await boss.post('/admin/categories', { name: 'Shirts' })).body.data;
    await boss.post('/admin/products', productBody(category.id, { status: 'ACTIVE' })).expect(409);
    const draft = (await boss.post('/admin/products', productBody(category.id)).expect(201)).body
      .data;
    await boss
      .patch(`/admin/products/${draft.id}`, productBody(category.id, { status: 'ACTIVE' }))
      .expect(409);
    const visitor = await createBrowser();
    await visitor.get('/products/cotton-shirt').expect(404);
  });

  it('shows shoppers the price but not the stock count', async () => {
    const boss = await admin();
    const { productId, variantId } = await publishedProduct(boss);
    const visitor = await createBrowser();
    const detail = (await visitor.get('/products/cotton-shirt').expect(200)).body.data;
    expect(detail.variants[0]).toMatchObject({ sku: 'SHIRT-M', pricePaise: 49900, inStock: true });
    expect(detail.variants[0]).not.toHaveProperty('stock');

    const list = (await visitor.get('/products?category=shirts').expect(200)).body;
    expect(list.meta.total).toBe(1);
    expect(list.data[0]).toMatchObject({ pricePaise: 49900, inStock: true });

    // The last variant of a published product can't be removed.
    await boss.del(`/admin/variants/${variantId}`).expect(409);
    await boss.del(`/admin/products/${productId}`).expect(200);
  });

  it('rejects duplicate variants and foreign colours', async () => {
    const boss = await admin();
    const { productId, category } = await publishedProduct(boss);
    const url = `/admin/products/${productId}/variants`;
    await boss.post(url, variantBody({ sku: 'OTHER', size: 'm' })).expect(409);
    await boss.post(url, variantBody({ size: 'L' })).expect(409); // same SKU

    const other = (await boss.post('/admin/products', productBody(category.id))).body.data;
    const colored = (
      await boss.post(`/admin/products/${other.id}/colors`, { name: 'Navy' }).expect(201)
    ).body.data;
    await boss.post(url, variantBody({ sku: 'NAVY', colorId: colored.colors[0].id })).expect(400);
  });
});

describe('stock', () => {
  it('never goes below zero and keeps a history', async () => {
    const boss = await admin();
    const { variantId } = await publishedProduct(boss);
    const url = `/admin/variants/${variantId}/stock`;

    const results = await Promise.all(
      [1, 2].map(() => boss.post(url, { change: -2, reason: 'ADJUSTMENT' })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    await boss.post(url, { change: -1, reason: 'RESTOCK' }).expect(400);

    const history = (await boss.get(`/admin/variants/${variantId}/movements`)).body.data;
    expect(history.map((m: { change: number }) => m.change)).toEqual([-2, 3]);
    const row = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
    expect(row.stock).toBe(1);
  });

  it('cannot be changed by editing the variant', async () => {
    const boss = await admin();
    const { variantId } = await publishedProduct(boss);
    await boss.patch(`/admin/variants/${variantId}`, variantBody({ stock: 999 })).expect(200);
    const row = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } });
    expect(row.stock).toBe(3);
  });
});

describe('images and collections', () => {
  it('accepts pasted links but not forged or insecure ones', async () => {
    const boss = await admin();
    const { productId } = await publishedProduct(boss);
    const url = `/admin/products/${productId}/images`;
    await boss.post(url, { url: 'https://example.com/a.jpg' }).expect(201);
    await boss.post(url, { url: 'http://example.com/a.jpg' }).expect(400);
    await boss.post(url, { url: 'javascript:alert(1)' }).expect(400);
    await boss
      .post(url, { url: 'https://evil.example/x.jpg', publicId: 'shop/products/x' })
      .expect(400);

    const signed = (await boss.post('/admin/uploads/signature').expect(200)).body.data;
    expect(signed.fields.signature).toMatch(/^[0-9a-f]{40}$/);
    expect(JSON.stringify(signed)).not.toContain('test-cloudinary-secret');
  });

  it('lists a collection and leaves drafts out', async () => {
    const boss = await admin();
    const { productId, category } = await publishedProduct(boss);
    const draft = (
      await boss.post('/admin/products', productBody(category.id, { title: 'Secret draft' }))
    ).body.data;
    const sale = (await boss.post('/admin/collections', { name: 'Sale' }).expect(201)).body.data;
    await boss
      .patch(`/admin/collections/${sale.id}/products`, { productIds: [draft.id, productId] })
      .expect(200);

    const visitor = await createBrowser();
    const list = (await visitor.get('/products?collection=sale').expect(200)).body.data;
    expect(list.map((p: { id: string }) => p.id)).toEqual([productId]);
    expect(await prisma.auditLog.count({ where: { entity: 'collection' } })).toBe(2);
  });
});
