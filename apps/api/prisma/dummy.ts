/**
 * DUMMY PHOTOS for testing before real products exist, kept in apps/web/public/dummy and
 * attached to the seeded hoodies. Everything here is removed by `npm run db:clear-dummy`.
 * Sources and credits: docs/DUMMY_ASSETS.md.
 *
 * Files are served by the web app, so their links are site paths like "/dummy/…" rather
 * than https links. Real photos should be added through Admin as usual.
 */
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PrismaClient } from '../src/generated/prisma/client';
import { DUMMY_CATEGORY_SLUGS, DUMMY_SLUGS, RETIRED_DUMMY_SLUGS } from './dummy-catalog';

export const PUBLIC_DIR = resolve(import.meta.dirname, '../../web/public');

/**
 * Photo order: the first is the front (cover), the second the side view for the hanger turn.
 * A product with no side photo gets no second photo, so the turn is never faked.
 */
const VIEWS = ['front', 'side', 'back', 'detail'] as const;
/** Real photos only: no drawings or placeholders. */
const PHOTO_TYPES = ['.jpg', '.jpeg', '.png', '.webp'];

const isDummyImage = (url: string) => url.includes('placehold.co') || url.startsWith('/dummy/');

function photosFor(publicDir: string, slug: string) {
  const dir = join(publicDir, 'dummy', slug);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir);
  const found = VIEWS.flatMap((view) => {
    const type = PHOTO_TYPES.find((t) => files.some((f) => f.toLowerCase() === view + t));
    const file = type && files.find((f) => f.toLowerCase() === view + type);
    return file ? [{ view, url: `/dummy/${slug}/${file}` }] : [];
  });
  // Without a side photo, a back or detail photo in second place would be shown as the side.
  return found[1]?.view === 'side' ? found : found.slice(0, 1);
}

/**
 * Puts the dummy photos that are present onto the seeded products. Safe to run again, and
 * never replaces a photo added through Admin.
 */
export async function attachDummyPhotos(prisma: PrismaClient, publicDir = PUBLIC_DIR) {
  let photos = 0;
  for (const slug of DUMMY_SLUGS) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { images: { orderBy: { position: 'asc' } }, colors: true },
    });
    if (!product) continue;

    const found = photosFor(publicDir, slug);
    const current = product.images.map((i) => i.url);
    const changed = found.map((p) => p.url).join() !== current.join();
    if (!found.length || !changed || !current.every(isDummyImage)) continue;
    await prisma.$transaction([
      prisma.productImage.deleteMany({ where: { productId: product.id } }),
      prisma.productImage.createMany({
        data: found.map((p, position) => ({
          productId: product.id,
          colorId: product.colors[0]?.id ?? null,
          publicId: '',
          url: p.url,
          alt: `${product.title}, ${p.view} (dummy photo)`,
          position,
        })),
      }),
    ]);
    photos += found.length;
  }
  return photos;
}

/**
 * Removes the given dummy products. One that is part of an order cannot be deleted (the order
 * must keep its record), so it is archived instead: hidden from the shop.
 */
async function removeProducts(prisma: PrismaClient, slugs: readonly string[]) {
  const deleted: string[] = [];
  const archived: string[] = [];
  for (const slug of slugs) {
    const product = await prisma.product.findUnique({ where: { slug } });
    if (!product) continue;
    const ordered = await prisma.orderItem.count({ where: { productId: product.id } });
    if (ordered) {
      await prisma.product.update({ where: { id: product.id }, data: { status: 'ARCHIVED' } });
      archived.push(product.title);
    } else {
      await prisma.product.delete({ where: { id: product.id } });
      deleted.push(product.title);
    }
  }
  return { deleted, archived };
}

/** Removes dummy products that earlier seeds added with placeholder drawings only. */
export const removeRetiredDummy = (prisma: PrismaClient) =>
  removeProducts(prisma, RETIRED_DUMMY_SLUGS);

/** Removes every dummy product, the emptied dummy categories, and the dummy photos. */
export async function clearDummy(prisma: PrismaClient, publicDir = PUBLIC_DIR) {
  const { deleted, archived } = await removeProducts(prisma, [
    ...DUMMY_SLUGS,
    ...RETIRED_DUMMY_SLUGS,
  ]);

  for (const slug of DUMMY_CATEGORY_SLUGS) {
    const category = await prisma.category.findUnique({
      where: { slug },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (category && !category._count.products && !category._count.children) {
      await prisma.category.delete({ where: { id: category.id } });
    }
  }

  const photoDir = join(publicDir, 'dummy');
  const removedPhotos = existsSync(photoDir);
  if (removedPhotos) rmSync(photoDir, { recursive: true, force: true });
  return { deleted, archived, removedPhotos };
}
