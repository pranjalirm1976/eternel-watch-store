import type {
  AdminReview,
  AdminReviewQuery,
  MyReview,
  ProductReviews,
  ReviewInput,
} from '@shop/shared';
import type { Prisma, Review, ReviewStatus } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { requireVisibleProduct, withProductLock } from '../catalog/product.service';

const toMine = (r: Review): MyReview => ({
  rating: r.rating,
  title: r.title,
  body: r.body,
  status: r.status,
});

/** The product's stars always equal its APPROVED reviews. Call inside the product lock. */
async function refreshRating(tx: Prisma.TransactionClient, productId: string) {
  const { _avg, _count } = await tx.review.aggregate({
    where: { productId, status: 'APPROVED' },
    _avg: { rating: true },
    _count: true,
  });
  await tx.product.update({
    where: { id: productId },
    data: { ratingAvg: Math.round((_avg.rating ?? 0) * 10) / 10, reviewCount: _count },
  });
}

export async function listProductReviews(
  slug: string,
  { page, limit }: { page: number; limit: number },
) {
  const product = await requireVisibleProduct({ slug });
  const where = { productId: product.id, status: 'APPROVED' } as const;
  const [rows, groups] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { name: true } } },
    }),
    prisma.review.groupBy({ by: ['rating'], where, _count: true }),
  ]);

  const stars: ProductReviews['stars'] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const g of groups) stars[g.rating as keyof typeof stars] = g._count;
  const count = product.reviewCount;

  const data: ProductReviews = {
    average: Number(product.ratingAvg),
    count,
    stars,
    reviews: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      authorName: r.user.name.split(' ')[0] ?? 'Customer',
      isVerifiedPurchase: r.isVerifiedPurchase,
      createdAt: r.createdAt.toISOString(),
    })),
  };
  return { data, meta: { page, limit, total: count, totalPages: Math.ceil(count / limit) } };
}

export async function getMyReview(userId: string, productId: string) {
  const row = await prisma.review.findUnique({
    where: { userId_productId: { userId, productId } },
  });
  return row ? toMine(row) : null;
}

/** Creates or replaces the customer's one review. It is hidden until an admin approves it. */
export async function saveMyReview(userId: string, productId: string, input: ReviewInput) {
  await requireVisibleProduct({ id: productId });
  const bought = await prisma.orderItem.count({
    where: {
      productId,
      order: { userId, status: { in: ['DELIVERED', 'RETURN_REQUESTED', 'RETURNED'] } },
    },
  });
  return withProductLock(productId, async (tx) => {
    const data = { ...input, status: 'PENDING' as const, isVerifiedPurchase: bought > 0 };
    const row = await tx.review.upsert({
      where: { userId_productId: { userId, productId } },
      create: { ...data, userId, productId },
      update: data,
    });
    await refreshRating(tx, productId); // an edited review stops counting until re-approved
    return toMine(row);
  });
}

export function deleteMyReview(userId: string, productId: string) {
  return withProductLock(productId, async (tx) => {
    const { count } = await tx.review.deleteMany({ where: { userId, productId } });
    if (count === 0) throw AppError.notFound('Review not found');
    await refreshRating(tx, productId);
  });
}

// ── Admin moderation ────────────────────────────────────────────────────────

export async function listAdminReviews({ page, limit, status }: AdminReviewQuery) {
  const where = { status };
  const [rows, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { name: true, email: true } },
        product: { select: { title: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);
  const data: AdminReview[] = rows.map((r) => ({
    ...toMine(r),
    id: r.id,
    authorName: r.user.name,
    authorEmail: r.user.email,
    productTitle: r.product.title,
    isVerifiedPurchase: r.isVerifiedPurchase,
    createdAt: r.createdAt.toISOString(),
  }));
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function reviewProductId(id: string) {
  const row = await prisma.review.findUnique({ where: { id } });
  if (!row) throw AppError.notFound('Review not found');
  return row.productId;
}

export async function moderateReview(actor: Actor, id: string, status: ReviewStatus) {
  const productId = await reviewProductId(id);
  await withProductLock(productId, async (tx) => {
    await tx.review.update({ where: { id }, data: { status } });
    await refreshRating(tx, productId);
    await audit(actor, 'review.moderate', id, { status }, tx);
  });
}

export async function deleteReview(actor: Actor, id: string) {
  const productId = await reviewProductId(id);
  await withProductLock(productId, async (tx) => {
    await tx.review.delete({ where: { id } });
    await refreshRating(tx, productId);
    await audit(actor, 'review.delete', id, undefined, tx);
  });
}
