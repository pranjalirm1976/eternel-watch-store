import { z } from 'zod';
import {
  CASE_MATERIALS,
  GST_RATES,
  MOVEMENTS,
  PRODUCT_SORTS,
  PRODUCT_STATUSES,
  STOCK_ADJUST_REASONS,
  STRAP_MATERIALS,
} from '../constants/index';
import { idSchema, optionalText, paginationQuerySchema, slugSchema } from './common';

const name = (label: string, max = 80) => z.string().trim().min(2, `Enter the ${label}`).max(max);

/** Empty means "make one from the name" (or keep the current one when editing). */
const optionalSlug = z.union([z.literal('').transform(() => undefined), slugSchema]).optional();

const httpsUrl = z
  .url('Enter a full image link')
  .max(1000)
  .refine((v) => v.startsWith('https://'), 'The link must start with https://');

const optionalUrl = z
  .union([z.literal('').transform(() => null), httpsUrl])
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const optionalId = z
  .union([z.literal('').transform(() => null), idSchema])
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const groupFields = {
  name: name('name'),
  slug: optionalSlug,
  description: optionalText(1000),
  imageUrl: optionalUrl,
  isActive: z.boolean().default(true),
};

export const categorySchema = z.object({
  ...groupFields,
  parentId: optionalId,
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  /** Gets a slide in the homepage hero, in sortOrder. */
  showOnHome: z.boolean().default(false),
});

export const collectionSchema = z.object(groupFields);

export const collectionProductsSchema = z.object({
  productIds: z
    .array(idSchema)
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length, 'A product is listed twice'),
});

/** One value from a list; a form's empty choice means "not given". */
const optionalChoice = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .union([z.literal('').transform(() => null), z.enum(values)])
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalCount = (max: number) =>
  z
    .number('Enter a whole number')
    .int('Enter a whole number')
    .positive('Enter a number above 0')
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const productSchema = z.object({
  title: name('title', 150),
  slug: optionalSlug,
  description: z.string().trim().min(10, 'Describe the product (10+ characters)').max(5000),
  brand: optionalText(80),
  categoryId: z.uuid('Choose a category'),
  status: z.enum(PRODUCT_STATUSES).default('DRAFT'),
  isFeatured: z.boolean().default(false),
  gstRate: z
    .number()
    .int()
    .refine((v) => (GST_RATES as readonly number[]).includes(v), 'Choose a GST rate'),
  hsnCode: z
    .union([
      z.literal('').transform(() => null),
      z
        .string()
        .trim()
        .regex(/^\d{4,8}$/, '4 to 8 digits'),
    ])
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  movement: optionalChoice(MOVEMENTS),
  caseMaterial: optionalChoice(CASE_MATERIALS),
  strapMaterial: optionalChoice(STRAP_MATERIALS),
  crystal: optionalText(40),
  waterResistanceM: optionalCount(12_000),
  warrantyMonths: optionalCount(600),
});

export const colorSchema = z.object({
  name: z.string().trim().min(1, 'Enter the colour name').max(40),
  hexCode: z
    .union([
      z.literal('').transform(() => null),
      z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Like #1F2A44'),
    ])
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});

const MAX_PAISE = 1_000_000_000; // ₹1 crore
const price = z.number().int().positive('Enter a price above 0').max(MAX_PAISE);

const variantFields = z.object({
  colorId: optionalId,
  size: optionalText(20),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9_-]{1,39}$/, '2 to 40 letters, numbers, - or _')),
  pricePaise: price,
  compareAtPricePaise: price
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  weightGrams: z.number().int().positive('Enter the weight').max(100_000).default(500),
  lowStockThreshold: z.number().int().min(0).max(10_000).default(5),
  isActive: z.boolean().default(true),
});

const compareAtIsHigher = (v: { pricePaise: number; compareAtPricePaise: number | null }) =>
  v.compareAtPricePaise === null || v.compareAtPricePaise > v.pricePaise;
const compareAtError = {
  message: 'The original price must be higher than the selling price',
  path: ['compareAtPricePaise'],
};

/** Editing never changes stock directly: every stock change goes through stockAdjustSchema. */
export const variantUpdateSchema = variantFields.refine(compareAtIsHigher, compareAtError);
export const variantCreateSchema = variantFields
  .extend({ stock: z.number().int().min(0).max(1_000_000).default(0) })
  .refine(compareAtIsHigher, compareAtError);

export const stockAdjustSchema = z
  .object({
    change: z
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine((v) => v !== 0, 'Enter how many to add or remove'),
    reason: z.enum(STOCK_ADJUST_REASONS),
    note: optionalText(200),
  })
  .refine((v) => v.reason !== 'RESTOCK' || v.change > 0, {
    message: 'A restock can only add stock',
    path: ['change'],
  });

export const imageSchema = z.object({
  url: httpsUrl,
  /** Cloudinary id for uploaded files; empty for pasted links. */
  publicId: z.string().max(300).default(''),
  alt: optionalText(150),
  colorId: optionalId,
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

export const imageUpdateSchema = z.object({
  alt: optionalText(150),
  colorId: optionalId,
  position: z.number().int().min(0).max(1000),
});

export const productListQuerySchema = paginationQuerySchema.extend({
  category: slugSchema.optional(),
  collection: slugSchema.optional(),
  featured: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).optional(),
  size: z.string().trim().max(20).optional(),
  color: z.string().trim().max(40).optional(),
  movement: z.enum(MOVEMENTS).optional(),
  caseMaterial: z.enum(CASE_MATERIALS).optional(),
  strapMaterial: z.enum(STRAP_MATERIALS).optional(),
  /** At least this many metres. */
  water: z.coerce.number().int().min(0).max(12_000).optional(),
  /** In paise, without GST. */
  minPrice: z.coerce.number().int().min(0).max(MAX_PAISE).optional(),
  maxPrice: z.coerce.number().int().min(0).max(MAX_PAISE).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(PRODUCT_SORTS).optional(),
});

export const adminProductQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(80).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type CollectionInput = z.infer<typeof collectionSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type ColorInput = z.infer<typeof colorSchema>;
export type VariantCreateInput = z.infer<typeof variantCreateSchema>;
export type VariantUpdateInput = z.infer<typeof variantUpdateSchema>;
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
export type ImageInput = z.infer<typeof imageSchema>;
export type ImageUpdateInput = z.infer<typeof imageUpdateSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;
