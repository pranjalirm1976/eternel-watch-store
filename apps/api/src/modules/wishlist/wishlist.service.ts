import type { ProductCard } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { cardRelations, toCard } from '../catalog/catalog.mapper';
import { visibleCategories } from '../catalog/category.service';
import { requireVisibleProduct } from '../catalog/product.service';

const MAX_ITEMS = 200;

/** Newest first. Products that are no longer on sale are left out, not deleted. */
export async function listWishlist(userId: string): Promise<ProductCard[]> {
  const categoryIds = (await visibleCategories()).map((c) => c.id);
  const rows = await prisma.wishlistItem.findMany({
    where: { userId, product: { status: 'ACTIVE', categoryId: { in: categoryIds } } },
    orderBy: [{ createdAt: 'desc' }, { productId: 'desc' }],
    include: { product: { include: cardRelations } },
  });
  return rows.map((r) => toCard(r.product));
}

export async function wishlistIds(userId: string) {
  const rows = await prisma.wishlistItem.findMany({ where: { userId } });
  return rows.map((r) => r.productId);
}

/** Saving something twice is not an error. */
export async function addToWishlist(userId: string, productId: string) {
  await requireVisibleProduct({ id: productId });
  const others = await prisma.wishlistItem.count({ where: { userId, NOT: { productId } } });
  if (others >= MAX_ITEMS) throw AppError.conflict(`A wishlist holds up to ${MAX_ITEMS} products`);
  await prisma.wishlistItem.createMany({ data: { userId, productId }, skipDuplicates: true });
}

export async function removeFromWishlist(userId: string, productId: string) {
  await prisma.wishlistItem.deleteMany({ where: { userId, productId } });
}
