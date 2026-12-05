import { z } from 'zod';
import { COUPON_TYPES, LIMITS } from '../constants/index';
import { idSchema, optionalText } from './common';

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9_-]{3,30}$/, 'Codes are 3 to 30 letters, numbers, - or _'));

const quantity = z
  .number()
  .int()
  .min(1, 'Choose at least 1')
  .max(LIMITS.maxCartQuantityPerItem, `Up to ${LIMITS.maxCartQuantityPerItem} of each item`);

export const cartItemSchema = z.object({ variantId: idSchema, quantity });
export const cartQuantitySchema = z.object({ quantity });
export const applyCouponSchema = z.object({ code: couponCodeSchema });

/** The cart a visitor keeps in their browser. Note: no prices. The server decides those. */
export const guestCartSchema = z.object({
  items: z.array(cartItemSchema).max(LIMITS.maxCartLines),
  couponCode: couponCodeSchema.nullable().optional(),
});

const MAX_PAISE = 1_000_000_000;
const paise = z.number().int().min(0).max(MAX_PAISE);
const when = z.iso.datetime().nullable().default(null);

export const couponSchema = z
  .object({
    code: couponCodeSchema,
    description: optionalText(200),
    type: z.enum(COUPON_TYPES),
    /** PERCENT: 1 to 100. FIXED: paise. */
    value: z.number().int().positive('Enter a discount above 0').max(MAX_PAISE),
    maxDiscountPaise: paise.positive().nullable().default(null),
    minOrderPaise: paise.default(0),
    startsAt: when,
    endsAt: when,
    usageLimit: z.number().int().positive().max(1_000_000).nullable().default(null),
    perUserLimit: z.number().int().positive('At least 1').max(1000).default(1),
    isActive: z.boolean().default(true),
  })
  .refine((c) => c.type !== 'PERCENT' || c.value <= 100, {
    message: 'A percentage cannot be more than 100',
    path: ['value'],
  })
  .refine((c) => !c.startsAt || !c.endsAt || new Date(c.startsAt) < new Date(c.endsAt), {
    message: 'The end must be after the start',
    path: ['endsAt'],
  });

export type CartItemInput = z.infer<typeof cartItemSchema>;
export type GuestCart = z.infer<typeof guestCartSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
