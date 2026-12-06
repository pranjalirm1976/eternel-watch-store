import { z } from 'zod';
import { ORDER_STATUSES } from '../constants/index';
import { optionalText, paginationQuerySchema } from './common';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = z
  .string()
  .regex(DAY, 'Use a date like 2026-12-31')
  // JavaScript turns 30 February into 2 March, so the date must come back unchanged.
  .refine((v) => {
    const at = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === v;
  }, 'Not a real date');

/** Days are India days (IST), both ends included. Without dates: the last 30 days. */
export const dateRangeSchema = z
  .object({ from: day.optional(), to: day.optional() })
  .refine((r) => !r.from || !r.to || r.from <= r.to, {
    message: 'The start must be before the end',
    path: ['from'],
  })
  .refine(
    (r) => !r.from || !r.to || Date.parse(r.to) - Date.parse(r.from) <= 366 * 86_400_000,
    { message: 'Choose at most a year', path: ['from'] },
  );

export const orderExportQuerySchema = dateRangeSchema.and(
  z.object({ status: z.enum(ORDER_STATUSES).optional() }),
);

export const adminCustomerQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(80).optional(),
  blocked: z.enum(['true', 'false']).optional(),
});

export const blockCustomerSchema = z.object({
  blocked: z.boolean(),
  reason: optionalText(200),
});

export const activityQuerySchema = paginationQuerySchema.extend({
  entity: z.string().trim().max(40).optional(),
  entityId: z.uuid().optional(),
});

export type DateRangeQuery = z.infer<typeof dateRangeSchema>;
export type OrderExportQuery = z.infer<typeof orderExportQuerySchema>;
export type AdminCustomerQuery = z.infer<typeof adminCustomerQuerySchema>;
export type ActivityQuery = z.infer<typeof activityQuerySchema>;
