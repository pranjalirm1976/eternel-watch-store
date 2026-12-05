/**
 * DUMMY ASSETS for testing before real products exist: photos and 3D models kept in
 * apps/web/public, attached to the seeded hoodies. Everything here is removed by
 * `npm run db:clear-dummy`. Sources and licences: docs/DUMMY_ASSETS.md.
 *
 * Files are served by the web app, so their links are site paths like "/dummy/…" rather
 * than https links. Real photos and models should be added through Admin as usual.
 */
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PrismaClient } from '../src/generated/prisma/client';
import { HOODIES, slugOf } from './hoodies';

export const PUBLIC_DIR = resolve(import.meta.dirname, '../../web/public');

export const DUMMY_SLUGS = HOODIES.map(slugOf);

/**
 * Which model each hoodie gets, when its file is in apps/web/public/models.
 * Floral, Moto zip and Blossom have none on purpose, to test the photo viewer.
 */
export const DUMMY_MODELS: Record<string, string> = {
  'flame-hoodie': 'dummy-sketchfab-obridje-hoodie.glb',
  'star-hoodie': 'dummy-sketchfab-obridje-hoodie.glb',
  'acid-wash-hoodie': 'dummy-sketchfab-shoyox-hoodie.glb',
  'patchwork-hoodie': 'dummy-sketchfab-virtualpandora-hoodie.glb',
  'piped-zip-hoodie': 'dummy-procedural-piped-zip-hoodie.glb',
  'wave-hoodie': 'dummy-procedural-wave-hoodie.glb',
  'track-hoodie': 'dummy-procedural-track-hoodie.glb',
};

/** Photo order: the first is the cover, the second the side view on the rack. */
const VIEWS = ['front', 'side', 'back', 'detail'] as const;
const PHOTO_TYPES = ['.jpg', '.jpeg', '.png', '.webp'];

const isDummyImage = (url: string) => url.includes('placehold.co') || url.startsWith('/dummy/');
const isDummyModel = (url: string | null) => url === null || url.startsWith('/models/dummy-');

function photosFor(publicDir: string, slug: string) {
  const dir = join(publicDir, 'dummy', slug);
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir);
  return VIEWS.flatMap((view) => {
    const file = files.find((f) => PHOTO_TYPES.some((type) => f.toLowerCase() === view + type));
    return file ? [{ view, url: `/dummy/${slug}/${file}` }] : [];
  });
}

/**
 * Puts the dummy photos and models that are present onto the seeded hoodies. Safe to run
 * again, and never replaces a photo or model added through Admin.
 */
export async function attachDummyAssets(prisma: PrismaClient, publicDir = PUBLIC_DIR) {
  let photos = 0;
  let models = 0;
  for (const slug of DUMMY_SLUGS) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { images: { orderBy: { position: 'asc' } }, colors: true },
    });
    if (!product) continue;

    const found = photosFor(publicDir, slug);
    const current = product.images.map((i) => i.url);
    const changed = found.map((p) => p.url).join() !== current.join();
    if (found.length && changed && current.every(isDummyImage)) {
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

    const file = DUMMY_MODELS[slug];
    const url = file && `/models/${file}`;
    if (url && existsSync(join(publicDir, 'models', file)) && isDummyModel(product.modelUrl)) {
      if (product.modelUrl !== url) {
        await prisma.product.update({ where: { id: product.id }, data: { modelUrl: url } });
        models++;
      }
    }
  }
  return { photos, models };
}

/**
 * Removes the dummy hoodies and their files. A hoodie that is part of an order cannot be
 * deleted (the order must keep its record), so it is archived instead: hidden from the shop.
 */
export async function clearDummy(prisma: PrismaClient, publicDir = PUBLIC_DIR) {
  const deleted: string[] = [];
  const archived: string[] = [];
  for (const slug of DUMMY_SLUGS) {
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

  const category = await prisma.category.findUnique({
    where: { slug: 'hoodies' },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (category && !category._count.products && !category._count.children) {
    await prisma.category.delete({ where: { id: category.id } });
  }

  const files: string[] = [];
  const photoDir = join(publicDir, 'dummy');
  if (existsSync(photoDir)) {
    rmSync(photoDir, { recursive: true, force: true });
    files.push('dummy/');
  }
  const modelDir = join(publicDir, 'models');
  if (existsSync(modelDir)) {
    for (const f of readdirSync(modelDir).filter((f) => f.startsWith('dummy-'))) {
      rmSync(join(modelDir, f));
      files.push(`models/${f}`);
    }
  }
  return { deleted, archived, files };
}
