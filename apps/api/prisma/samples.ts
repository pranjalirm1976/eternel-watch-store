/** Takes sample products out again: the watches, and the garments this shop was first built with. */
import { existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PrismaClient } from '../src/generated/prisma/client';
import { WATCHES, WATCH_RANGES } from './watches';

export const PUBLIC_DIR = resolve(import.meta.dirname, '../../web/public');

/** Sample clothing from before this was a watch shop. The seed removes any still there. */
export const GARMENT_SLUGS = [
  'black-oversized-hoodie',
  'blossom-hoodie',
  'vintage-wash-wide-jeans',
  'straight-indigo-jeans',
  'white-oxford-shirt',
  'black-leather-varsity-jacket',
  'light-wash-denim-jacket',
  'raw-denim-jacket',
];
const GARMENT_CATEGORY_SLUGS = ['hoodies', 'jeans', 'shirts', 'jackets'];

/**
 * Removes the given sample products, then the given categories if nothing is left in them. A
 * product in an order cannot be deleted (the order must keep its record), so it is archived
 * instead, and its category is hidden.
 */
async function remove(
  prisma: PrismaClient,
  slugs: readonly string[],
  categorySlugs: readonly string[],
) {
  const deleted: string[] = [];
  const archived: string[] = [];
  for (const slug of slugs) {
    const product = await prisma.product.findUnique({ where: { slug } });
    if (!product) continue;
    if (await prisma.orderItem.count({ where: { productId: product.id } })) {
      await prisma.product.update({ where: { id: product.id }, data: { status: 'ARCHIVED' } });
      archived.push(product.title);
    } else {
      await prisma.product.delete({ where: { id: product.id } });
      deleted.push(product.title);
    }
  }
  for (const slug of categorySlugs) {
    const category = await prisma.category.findUnique({
      where: { slug },
      include: {
        _count: { select: { products: true, children: true } },
        products: { where: { status: { not: 'ARCHIVED' } }, take: 1 },
      },
    });
    if (!category || category._count.children || category.products.length) continue;
    if (category._count.products) {
      await prisma.category.update({ where: { id: category.id }, data: { isActive: false } });
    } else {
      await prisma.category.delete({ where: { id: category.id } });
    }
  }
  return { deleted, archived };
}

export const removeGarments = (prisma: PrismaClient) =>
  remove(prisma, GARMENT_SLUGS, GARMENT_CATEGORY_SLUGS);

/** Removes every sample product, the emptied sample categories, and the sample product photos. */
export async function clearSamples(prisma: PrismaClient, publicDir = PUBLIC_DIR) {
  const result = await remove(
    prisma,
    [...WATCHES.map((w) => w.slug), ...GARMENT_SLUGS],
    [...WATCH_RANGES.map((r) => r.slug), ...GARMENT_CATEGORY_SLUGS],
  );
  // Only the product photos: /watches/hero.webp belongs to the homepage.
  let removedPhotos = 0;
  for (const { slug } of WATCHES) {
    const dir = join(publicDir, 'watches', slug);
    if (!existsSync(dir)) continue;
    rmSync(dir, { recursive: true, force: true });
    removedPhotos++;
  }
  return { ...result, removedPhotos };
}
