import type { AdminCollection, CollectionInput } from '@shop/shared';
import { audit, type Actor } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { toCollection } from './catalog.mapper';
import { chooseSlug } from './slug';

export async function listAdminCollections(): Promise<AdminCollection[]> {
  const rows = await prisma.collection.findMany({
    orderBy: { name: 'asc' },
    include: { products: { orderBy: { position: 'asc' } } },
  });
  return rows.map((c) => ({ ...toCollection(c), productIds: c.products.map((p) => p.productId) }));
}

export async function listActiveCollections() {
  const rows = await prisma.collection.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });
  return rows.map(toCollection);
}

async function find(id: string) {
  const row = await prisma.collection.findUnique({ where: { id } });
  if (!row) throw AppError.notFound('Collection not found');
  return row;
}

const slugTaken = (id?: string) => async (slug: string) =>
  (await prisma.collection.count({ where: { slug, NOT: id ? { id } : undefined } })) > 0;

export async function createCollection(actor: Actor, input: CollectionInput) {
  const slug = await chooseSlug(input.slug, input.name, slugTaken());
  const row = await prisma.collection.create({ data: { ...input, slug } });
  await audit(actor, 'collection.create', row.id, input);
  return toCollection(row);
}

export async function updateCollection(actor: Actor, id: string, input: CollectionInput) {
  const current = await find(id);
  const slug = input.slug ? await chooseSlug(input.slug, input.name, slugTaken(id)) : current.slug;
  const row = await prisma.collection.update({ where: { id }, data: { ...input, slug } });
  await audit(actor, 'collection.update', id, input);
  return toCollection(row);
}

/** Replaces the whole list; the order given is the order shown. */
export async function setCollectionProducts(actor: Actor, id: string, productIds: string[]) {
  await find(id);
  const found = await prisma.product.count({ where: { id: { in: productIds } } });
  if (found !== productIds.length) throw AppError.badRequest('One of those products is gone');
  await prisma.$transaction([
    prisma.collectionProduct.deleteMany({ where: { collectionId: id } }),
    prisma.collectionProduct.createMany({
      data: productIds.map((productId, position) => ({ collectionId: id, productId, position })),
    }),
  ]);
  await audit(actor, 'collection.products', id, { productIds });
}

export async function deleteCollection(actor: Actor, id: string) {
  const row = await find(id);
  await prisma.collection.delete({ where: { id } });
  await audit(actor, 'collection.delete', id, { name: row.name });
}
