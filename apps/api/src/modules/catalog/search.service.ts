// Product search and filtering. Written in SQL because sorting by "cheapest matching
// variant" can't be expressed with Prisma's query builder.
// Every value goes in through Prisma.sql placeholders, never by joining strings.
import type { PaginationMeta, ProductFilters, ProductListQuery } from '@shop/shared';
import { Prisma } from '../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { cardRelations, toCard } from './catalog.mapper';
import { visibleCategories, withDescendants } from './category.service';

const MAX_WORDS = 6;

/** "50% off" must search for a real percent sign, not "anything". */
const contains = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

const uuid = (id: string) => Prisma.sql`${id}::uuid`;

/** Turns the query into the shared FROM … WHERE part. Null means nothing can match. */
async function buildMatch(query: ProductListQuery) {
  const categories = await visibleCategories();
  let categoryIds = categories.map((c) => c.id);
  if (query.category) {
    const root = categories.find((c) => c.slug === query.category);
    if (!root) throw AppError.notFound('Category not found');
    categoryIds = withDescendants(root.id, categories);
  }

  let collectionId: string | null = null;
  if (query.collection) {
    const collection = await prisma.collection.findFirst({
      where: { slug: query.collection, isActive: true },
    });
    if (!collection) throw AppError.notFound('Collection not found');
    collectionId = collection.id;
  }
  if (categoryIds.length === 0) return null;

  // Size, colour, price and stock must all be true of the SAME variant.
  const where = [
    Prisma.sql`p."status" = 'ACTIVE'`,
    Prisma.sql`v."isActive"`,
    Prisma.sql`p."categoryId" IN (${Prisma.join(categoryIds.map(uuid))})`,
  ];
  if (query.featured) where.push(Prisma.sql`p."isFeatured" = ${query.featured === 'true'}`);
  if (query.brand) where.push(Prisma.sql`lower(p."brand") = lower(${query.brand})`);
  if (query.movement) where.push(Prisma.sql`p."movement" = ${query.movement}`);
  if (query.caseMaterial) where.push(Prisma.sql`p."caseMaterial" = ${query.caseMaterial}`);
  if (query.strapMaterial) where.push(Prisma.sql`p."strapMaterial" = ${query.strapMaterial}`);
  if (query.water) where.push(Prisma.sql`p."waterResistanceM" >= ${query.water}`);
  if (query.size) where.push(Prisma.sql`lower(v."size") = lower(${query.size})`);
  if (query.color) {
    where.push(Prisma.sql`EXISTS (SELECT 1 FROM "product_colors" pc
      WHERE pc."id" = v."colorId" AND lower(pc."name") = lower(${query.color}))`);
  }
  if (query.minPrice !== undefined) where.push(Prisma.sql`v."pricePaise" >= ${query.minPrice}`);
  if (query.maxPrice !== undefined) where.push(Prisma.sql`v."pricePaise" <= ${query.maxPrice}`);
  if (query.inStock === 'true') where.push(Prisma.sql`v."stock" > 0`);
  // Every word has to appear somewhere.
  for (const word of (query.q ?? '').split(/\s+/).filter(Boolean).slice(0, MAX_WORDS)) {
    const like = contains(word);
    where.push(Prisma.sql`(p."title" ILIKE ${like} OR p."brand" ILIKE ${like}
      OR p."description" ILIKE ${like} OR c."name" ILIKE ${like} OR v."sku" ILIKE ${like}
      OR p."movement" ILIKE ${like} OR p."caseMaterial" ILIKE ${like}
      OR p."strapMaterial" ILIKE ${like})`);
  }

  const collectionJoin = collectionId
    ? Prisma.sql`JOIN "collection_products" cp
        ON cp."productId" = p."id" AND cp."collectionId" = ${collectionId}::uuid`
    : Prisma.empty;

  return {
    collectionId,
    from: Prisma.sql`FROM "products" p
      JOIN "categories" c ON c."id" = p."categoryId"
      JOIN "product_variants" v ON v."productId" = p."id"
      ${collectionJoin}
      WHERE ${Prisma.join(where, ' AND ')}`,
  };
}

/** The variant a card shows: in stock first, then cheapest. */
const bestFirst = Prisma.sql`ORDER BY (v."stock" > 0) DESC, v."pricePaise", v."id"`;
const shownPrice = Prisma.sql`(array_agg(v."pricePaise" ${bestFirst}))[1]`;

function ordering(query: ProductListQuery, inCollection: boolean) {
  const newest = Prisma.sql`p."createdAt" DESC, p."id" DESC`;
  switch (query.sort) {
    case 'newest':
      return newest;
    case 'price_asc':
      return Prisma.sql`${shownPrice} ASC, ${newest}`;
    case 'price_desc':
      return Prisma.sql`${shownPrice} DESC, ${newest}`;
    case 'rating':
      return Prisma.sql`p."ratingAvg" DESC, p."reviewCount" DESC, ${newest}`;
    default:
      // No choice made: best title match when searching, the admin's order in a collection.
      if (query.q) {
        return Prisma.sql`(p."title" ILIKE ${contains(query.q)}) DESC, ${newest}`;
      }
      return inCollection ? Prisma.sql`MIN(cp."position"), p."id"` : newest;
  }
}

export async function searchProducts(query: ProductListQuery) {
  const { page, limit } = query;
  const meta = (total: number): PaginationMeta => ({
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
  const match = await buildMatch(query);
  if (!match) return { data: [], meta: meta(0) };

  const [hits, counted] = await Promise.all([
    prisma.$queryRaw<{ id: string; variantId: string }[]>`
      SELECT p."id", (array_agg(v."id" ${bestFirst}))[1] AS "variantId"
      ${match.from}
      GROUP BY p."id"
      ORDER BY ${ordering(query, match.collectionId !== null)}
      LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
    prisma.$queryRaw<
      { total: number }[]
    >`SELECT COUNT(DISTINCT p."id")::int AS total ${match.from}`,
  ]);

  const rows = await prisma.product.findMany({
    where: { id: { in: hits.map((h) => h.id) } },
    include: cardRelations,
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const data = hits.flatMap((hit) => {
    const product = byId.get(hit.id);
    return product ? [toCard(product, hit.variantId)] : [];
  });
  return { data, meta: meta(counted[0]?.total ?? 0) };
}

interface FilterRow {
  brand: string | null;
  size: string | null;
  color: string | null;
  movement: string | null;
  caseMaterial: string | null;
  strapMaterial: string | null;
  waterResistanceM: number | null;
}

const filterRows = (from: Prisma.Sql) => prisma.$queryRaw<FilterRow[]>`
  SELECT DISTINCT p."brand", v."size", p."movement", p."caseMaterial", p."strapMaterial",
    p."waterResistanceM",
    (SELECT pc."name" FROM "product_colors" pc WHERE pc."id" = v."colorId") AS color
  ${from}
  LIMIT 2000`;

export async function productFilters(query: ProductListQuery): Promise<ProductFilters> {
  // Offer every choice in this category/search, not only those left after filtering.
  const match = await buildMatch({
    page: 1,
    limit: 1,
    q: query.q,
    category: query.category,
    collection: query.collection,
  });
  const rows = match ? await filterRows(match.from) : [];
  const unique = (values: (string | null)[]) => {
    const seen = new Map(values.flatMap((v) => (v ? [[v.toLowerCase(), v] as const] : [])));
    return [...seen.values()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  };
  return {
    brands: unique(rows.map((r) => r.brand)),
    sizes: unique(rows.map((r) => r.size)),
    colors: unique(rows.map((r) => r.color)),
    movements: unique(rows.map((r) => r.movement)),
    caseMaterials: unique(rows.map((r) => r.caseMaterial)),
    strapMaterials: unique(rows.map((r) => r.strapMaterial)),
    maxWaterResistanceM: Math.max(0, ...rows.map((r) => r.waterResistanceM ?? 0)),
  };
}
