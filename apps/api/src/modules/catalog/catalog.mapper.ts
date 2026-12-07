import type {
  AdminProduct,
  AdminVariant,
  Category as CategoryDto,
  Collection as CollectionDto,
  ProductCard,
  ProductColor as ColorDto,
  ProductImage as ImageDto,
  Variant,
  WatchSpecs,
} from '@shop/shared';
import type {
  Category,
  Collection,
  Prisma,
  Product,
  ProductColor,
  ProductImage,
  ProductVariant,
} from '../../generated/prisma/client';

export const toCollection = (c: Collection): CollectionDto => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  description: c.description,
  imageUrl: c.imageUrl,
  isActive: c.isActive,
});

export const toCategory = (c: Category): CategoryDto => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  description: c.description,
  imageUrl: c.imageUrl,
  isActive: c.isActive,
  parentId: c.parentId,
  sortOrder: c.sortOrder,
  showOnHome: c.showOnHome,
});

export const toColor = (c: ProductColor): ColorDto => ({
  id: c.id,
  name: c.name,
  hexCode: c.hexCode,
});

export const toImage = (i: ProductImage): ImageDto => ({
  id: i.id,
  url: i.url,
  alt: i.alt,
  colorId: i.colorId,
  position: i.position,
});

export const toVariant = (v: ProductVariant): Variant => ({
  id: v.id,
  colorId: v.colorId,
  size: v.size,
  sku: v.sku,
  pricePaise: v.pricePaise,
  compareAtPricePaise: v.compareAtPricePaise,
  inStock: v.stock > 0,
});

const toAdminVariant = (v: ProductVariant): AdminVariant => ({
  ...toVariant(v),
  stock: v.stock,
  lowStockThreshold: v.lowStockThreshold,
  weightGrams: v.weightGrams,
  isActive: v.isActive,
});

export const imageOrder = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ProductImageOrderByWithRelationInput[];

export const productRelations = {
  colors: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  images: { orderBy: imageOrder },
  variants: { orderBy: { id: 'asc' } },
} satisfies Prisma.ProductInclude;

type FullProduct = Prisma.ProductGetPayload<{ include: typeof productRelations }>;

export const toSpecs = (p: Product): WatchSpecs => ({
  movement: p.movement,
  caseMaterial: p.caseMaterial,
  strapMaterial: p.strapMaterial,
  crystal: p.crystal,
  waterResistanceM: p.waterResistanceM,
  warrantyMonths: p.warrantyMonths,
});

export const toAdminProduct = (p: FullProduct): AdminProduct => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  description: p.description,
  brand: p.brand,
  categoryId: p.categoryId,
  status: p.status,
  isFeatured: p.isFeatured,
  gstRate: p.gstRate,
  hsnCode: p.hsnCode,
  ...toSpecs(p),
  colors: p.colors.map(toColor),
  images: p.images.map(toImage),
  variants: p.variants.map(toAdminVariant),
});

export const cardRelations = {
  colors: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
  images: { orderBy: imageOrder, take: 2 },
  variants: { where: { isActive: true }, orderBy: { pricePaise: 'asc' } },
} satisfies Prisma.ProductInclude;

/**
 * The card shows the cheapest variant that can be bought (or the cheapest, if all sold out).
 * A search passes the variant that matched the filters instead.
 */
export function toCard(
  p: Prisma.ProductGetPayload<{ include: typeof cardRelations }>,
  variantId?: string,
): ProductCard {
  const matched = p.variants.find((v) => v.id === variantId);
  const best = matched ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const color = p.colors.find((c) => c.id === best?.colorId) ?? p.colors[0];
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    brand: p.brand,
    imageUrl: p.images[0]?.url ?? null,
    colorHex: color?.hexCode ?? null,
    colorName: color?.name ?? null,
    movement: p.movement,
    secondImageUrl: p.images[1]?.url ?? null,
    pricePaise: best?.pricePaise ?? null,
    compareAtPricePaise: best?.compareAtPricePaise ?? null,
    inStock: matched ? matched.stock > 0 : p.variants.some((v) => v.stock > 0),
    ratingAvg: Number(p.ratingAvg),
    reviewCount: p.reviewCount,
  };
}
