import { MAX_CATEGORY_DEPTH, type AdminCategory, type CategoryInput } from '@shop/shared';
import type { Category, Prisma } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { toCategory } from './catalog.mapper';
import { chooseSlug } from './slug';

const order = [
  { sortOrder: 'asc' },
  { name: 'asc' },
] satisfies Prisma.CategoryOrderByWithRelationInput[];

/** Categories a shopper can see: switched on, and so is every category above them. */
export async function visibleCategories(): Promise<Category[]> {
  const all = await prisma.category.findMany({ orderBy: order });
  const byId = new Map(all.map((c) => [c.id, c]));
  const visible = (c: Category): boolean => {
    if (!c.isActive) return false;
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    return parent ? visible(parent) : true;
  };
  return all.filter(visible);
}

/** The category itself plus everything nested inside it. */
export function withDescendants(rootId: string, all: Category[]): string[] {
  return [
    rootId,
    ...all.filter((c) => c.parentId === rootId).flatMap((c) => withDescendants(c.id, all)),
  ];
}

export async function listAdminCategories(): Promise<AdminCategory[]> {
  const rows = await prisma.category.findMany({
    orderBy: order,
    include: { _count: { select: { products: true } } },
  });
  return rows.map((c) => ({ ...toCategory(c), productCount: c._count.products }));
}

/** Rejects loops ("A inside B inside A") and trees nested deeper than the limit. */
async function checkParent(
  tx: Prisma.TransactionClient,
  parentId: string | null,
  id: string | null,
) {
  if (!parentId) return;
  const all = await tx.category.findMany();
  const byId = new Map(all.map((c) => [c.id, c]));
  if (!byId.has(parentId)) throw AppError.badRequest('That parent category does not exist');
  if (id && withDescendants(id, all).includes(parentId)) {
    throw AppError.badRequest('A category cannot be placed inside itself');
  }
  let depth = 0;
  for (let c = byId.get(parentId); c; c = c.parentId ? byId.get(c.parentId) : undefined) depth++;
  const height = (rootId: string): number =>
    1 + Math.max(0, ...all.filter((c) => c.parentId === rootId).map((c) => height(c.id)));
  if (depth + (id ? height(id) : 1) > MAX_CATEGORY_DEPTH) {
    throw AppError.badRequest(`Categories can be nested ${MAX_CATEGORY_DEPTH} levels deep at most`);
  }
}

/** One tree change at a time, so two admins can't create a loop between them. */
function withTreeLock<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('category-tree'))`;
    return work(tx);
  });
}

const slugTaken = (tx: Prisma.TransactionClient, id?: string) => async (slug: string) =>
  (await tx.category.count({ where: { slug, NOT: id ? { id } : undefined } })) > 0;

export function createCategory(actor: Actor, input: CategoryInput) {
  return withTreeLock(async (tx) => {
    await checkParent(tx, input.parentId, null);
    const slug = await chooseSlug(input.slug, input.name, slugTaken(tx));
    const row = await tx.category.create({ data: { ...input, slug } });
    await audit(actor, 'category.create', row.id, input, tx);
    return toCategory(row);
  });
}

export function updateCategory(actor: Actor, id: string, input: CategoryInput) {
  return withTreeLock(async (tx) => {
    const current = await tx.category.findUnique({ where: { id } });
    if (!current) throw AppError.notFound('Category not found');
    await checkParent(tx, input.parentId, id);
    const slug = input.slug
      ? await chooseSlug(input.slug, input.name, slugTaken(tx, id))
      : current.slug;
    const row = await tx.category.update({ where: { id }, data: { ...input, slug } });
    await audit(actor, 'category.update', id, input, tx);
    return toCategory(row);
  });
}

export function deleteCategory(actor: Actor, id: string) {
  return withTreeLock(async (tx) => {
    const row = await tx.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!row) throw AppError.notFound('Category not found');
    if (row._count.products || row._count.children) {
      throw AppError.conflict('Move or delete its products and sub-categories first');
    }
    await tx.category.delete({ where: { id } });
    await audit(actor, 'category.delete', id, { name: row.name }, tx);
  });
}
