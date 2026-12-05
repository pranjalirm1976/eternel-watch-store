import type {
  AdminProductQuery,
  AdminProductRow,
  PaginationMeta,
  ProductDetail,
  ProductInput,
} from '@shop/shared';
import type { Prisma } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { destroyUpload } from '../../lib/cloudinary';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { productRelations, toAdminProduct, toColor, toImage, toVariant } from './catalog.mapper';
import { visibleCategories } from './category.service';
import { chooseSlug } from './slug';

const pageMeta = (page: number, limit: number, total: number): PaginationMeta => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

// ── Storefront ──────────────────────────────────────────────────────────────

/** The product, if shoppers can currently see it. Otherwise "not found". */
export async function requireVisibleProduct(where: { id: string } | { slug: string }) {
  const p = await prisma.product.findFirst({ where: { ...where, status: 'ACTIVE' } });
  const visible = p && (await visibleCategories()).some((c) => c.id === p.categoryId);
  if (!p || !visible) throw AppError.notFound('Product not found');
  return p;
}

export async function getPublicProduct(slug: string): Promise<ProductDetail> {
  const p = await prisma.product.findFirst({
    where: { slug, status: 'ACTIVE' },
    include: { ...productRelations, category: true },
  });
  const visible = p && (await visibleCategories()).some((c) => c.id === p.categoryId);
  if (!p || !visible) throw AppError.notFound('Product not found');

  const variants = p.variants.filter((v) => v.isActive);
  const used = new Set(variants.map((v) => v.colorId));
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    description: p.description,
    brand: p.brand,
    gstRate: p.gstRate,
    category: { name: p.category.name, slug: p.category.slug },
    ratingAvg: Number(p.ratingAvg),
    reviewCount: p.reviewCount,
    colors: p.colors.filter((c) => used.has(c.id)).map(toColor),
    images: p.images.map(toImage),
    variants: variants.map(toVariant),
    modelUrl: p.modelUrl,
  };
}

// ── Admin ───────────────────────────────────────────────────────────────────

export async function listAdminProducts({
  page,
  limit,
  q,
  status,
  missingModel,
}: AdminProductQuery) {
  const where: Prisma.ProductWhereInput = {
    status,
    ...(missingModel ? { modelUrl: null } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { category: true, variants: true },
    }),
    prisma.product.count({ where }),
  ]);
  const data: AdminProductRow[] = rows.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    status: p.status,
    categoryName: p.category.name,
    variantCount: p.variants.length,
    totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
    lowStock: p.variants.some((v) => v.isActive && v.stock <= v.lowStockThreshold),
    hasModel: p.modelUrl !== null,
  }));
  return { data, meta: pageMeta(page, limit, total) };
}

export async function getAdminProduct(id: string) {
  const p = await prisma.product.findUnique({ where: { id }, include: productRelations });
  if (!p) throw AppError.notFound('Product not found');
  return toAdminProduct(p);
}

/** Locks the product row so checks like "is this the last variant?" can't race each other. */
export function withProductLock<T>(
  productId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "products" WHERE "id" = ${productId}::uuid FOR UPDATE`;
    return work(tx);
  });
}

/** A published product must always have something a shopper can pick. */
export async function assertSellable(tx: Prisma.TransactionClient, productId: string) {
  const product = await tx.product.findUniqueOrThrow({
    where: { id: productId },
    include: { _count: { select: { variants: { where: { isActive: true } } } } },
  });
  if (product.status === 'ACTIVE' && product._count.variants === 0) {
    throw AppError.conflict('A published product needs at least one active variant');
  }
}

async function checkCategory(categoryId: string) {
  if (!(await prisma.category.count({ where: { id: categoryId } }))) {
    throw AppError.badRequest('That category does not exist');
  }
}

const slugTaken = (id?: string) => async (slug: string) =>
  (await prisma.product.count({ where: { slug, NOT: id ? { id } : undefined } })) > 0;

export async function createProduct(actor: Actor, input: ProductInput) {
  if (input.status === 'ACTIVE') {
    throw AppError.conflict('Save it as a draft, add a variant, then publish');
  }
  await checkCategory(input.categoryId);
  const slug = await chooseSlug(input.slug, input.title, slugTaken());
  const row = await prisma.product.create({ data: { ...input, slug } });
  await audit(actor, 'product.create', row.id, input);
  return getAdminProduct(row.id);
}

export async function updateProduct(actor: Actor, id: string, input: ProductInput) {
  const current = await prisma.product.findUnique({ where: { id } });
  if (!current) throw AppError.notFound('Product not found');
  await checkCategory(input.categoryId);
  const slug = input.slug ? await chooseSlug(input.slug, input.title, slugTaken(id)) : current.slug;
  await withProductLock(id, async (tx) => {
    await tx.product.update({ where: { id }, data: { ...input, slug } });
    await assertSellable(tx, id);
    await audit(actor, 'product.update', id, input, tx);
  });
  return getAdminProduct(id);
}

export async function deleteProduct(actor: Actor, id: string) {
  const images = await withProductLock(id, async (tx) => {
    const product = await tx.product.findUnique({ where: { id }, include: { images: true } });
    if (!product) throw AppError.notFound('Product not found');
    if (await tx.orderItem.count({ where: { variant: { productId: id } } })) {
      throw AppError.conflict('This product has orders. Archive it instead of deleting.');
    }
    await tx.product.delete({ where: { id } });
    await audit(actor, 'product.delete', id, { title: product.title }, tx);
    return product.images;
  });
  images.forEach((i) => destroyUpload(i.publicId));
}
