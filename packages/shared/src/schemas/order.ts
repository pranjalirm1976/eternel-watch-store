import { z } from 'zod';
import {
  ADMIN_ORDER_STATUSES,
  LIMITS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  RETURN_REASONS,
  RETURN_STATUSES,
  RETURN_TYPES,
  type ReturnReason,
} from '../constants/index';
import { idSchema, optionalText, paginationQuerySchema } from './common';

export const checkoutQuoteSchema = z.object({ paymentMethod: z.enum(PAYMENT_METHODS) });

export const placeOrderSchema = z.object({
  addressId: z.uuid('Choose a delivery address'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  /** Made by the browser once per attempt, so a double click can't order twice. */
  idempotencyKey: idSchema,
  /** The total the customer saw. If the real one differs, we ask them to look again. */
  expectedTotalPaise: z.number().int().min(0),
});

/** Exactly the three values Razorpay's checkout hands back to the browser. */
export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  razorpay_signature: z.string().min(1).max(200),
});

export const cancelOrderSchema = z.object({ reason: optionalText(200) });

export const orderStatusUpdateSchema = z.object({
  status: z.enum(ADMIN_ORDER_STATUSES),
  note: optionalText(200),
});

export const adminOrderQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
});

/**
 * Sending an order. With Shiprocket, it books the courier and prints the label. By hand, the
 * admin types what the courier gave them.
 */
export const createShipmentSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('SHIPROCKET') }),
  z.object({
    mode: z.literal('MANUAL'),
    courierName: z.string().trim().min(2, 'Enter the courier name').max(60),
    awbCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{4,40}$/, 'Enter the tracking number (letters, digits and - only)'),
    trackingUrl: z
      .union([
        z.literal('').transform(() => null),
        z
          .url('Enter a full link')
          .max(300)
          .refine((v) => v.startsWith('https://'), 'The link must start with https://'),
      ])
      .nullable()
      .optional()
      .transform((v) => v ?? null),
  }),
]);

export type CreateShipmentInput = z.infer<typeof createShipmentSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type OrderStatusUpdate = z.infer<typeof orderStatusUpdateSchema>;
export type AdminOrderQuery = z.infer<typeof adminOrderQuerySchema>;

// ── Returns and exchanges ───────────────────────────────────────────────────

export const createReturnSchema = z
  .object({
    type: z.enum(RETURN_TYPES),
    reason: z.enum(Object.keys(RETURN_REASONS) as [ReturnReason, ...ReturnReason[]]),
    note: optionalText(500),
    items: z
      .array(
        z.object({
          orderItemId: idSchema,
          quantity: z.number().int().min(1).max(LIMITS.maxCartQuantityPerItem),
          /** For an exchange: the size wanted instead. */
          exchangeVariantId: idSchema.optional(),
        }),
      )
      .min(1, 'Choose at least one item')
      .max(LIMITS.maxCartLines)
      .refine(
        (items) => new Set(items.map((i) => i.orderItemId)).size === items.length,
        'Each item can be listed once',
      ),
  })
  .superRefine((value, ctx) => {
    value.items.forEach((item, n) => {
      if (value.type === 'EXCHANGE' && !item.exchangeVariantId) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', n, 'exchangeVariantId'],
          message: 'Choose the size you want',
        });
      }
      if (value.type === 'REFUND' && item.exchangeVariantId) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', n, 'exchangeVariantId'],
          message: 'Only exchanges take a new size',
        });
      }
    });
  });

/**
 * Approving a return. SHIPROCKET books a courier to collect it, MANUAL records a courier the
 * admin arranged, CUSTOMER means the customer sends it back themselves.
 */
export const approveReturnSchema = z.discriminatedUnion('pickup', [
  z.object({ pickup: z.literal('SHIPROCKET'), note: optionalText(300) }),
  z.object({ pickup: z.literal('CUSTOMER'), note: optionalText(300) }),
  createShipmentSchema.options[1]
    .omit({ mode: true })
    .extend({ pickup: z.literal('MANUAL'), note: optionalText(300) }),
]);

export const rejectReturnSchema = z.object({
  note: z.string().trim().min(3, 'Tell the customer why').max(300),
});

/** The shop has the parcel: which items can be sold again. */
export const receiveReturnSchema = z.object({
  items: z
    .array(z.object({ returnItemId: idSchema, restock: z.boolean() }))
    .min(1)
    .max(LIMITS.maxCartLines),
  note: optionalText(300),
});

/** A Cash on Delivery refund the admin has sent by bank or UPI transfer. */
export const manualRefundSchema = z.object({
  reference: z.string().trim().min(3, 'Enter the transfer reference').max(100),
});

export const adminReturnQuerySchema = paginationQuerySchema.extend({
  status: z.enum(RETURN_STATUSES).optional(),
});

export type CreateReturnInput = z.infer<typeof createReturnSchema>;
export type ApproveReturnInput = z.infer<typeof approveReturnSchema>;
export type ReceiveReturnInput = z.infer<typeof receiveReturnSchema>;
export type AdminReturnQuery = z.infer<typeof adminReturnQuerySchema>;
