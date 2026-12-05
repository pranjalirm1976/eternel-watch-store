import { z } from 'zod';
import { LIMITS } from '../constants/index';

/** A database id (UUID). */
export const idSchema = z.uuid();

/** URL-friendly name, e.g. "mens-cotton-shirt". */
export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes');

/** Indian 6-digit PIN code (cannot start with 0). */
export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code');

/** Indian mobile number: 10 digits starting 6-9, optional +91 / 0 prefix (normalised to 10 digits). */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))
  .pipe(z.string().regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit mobile number'));

/** ?page=2&limit=20 — query strings are text, so we coerce to numbers. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(LIMITS.maxPageSize).default(LIMITS.defaultPageSize),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Optional free text: blank becomes null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v || null);
