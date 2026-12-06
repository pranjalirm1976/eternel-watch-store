import { z } from 'zod';
import { ADMIN_ORDER_STATUSES, ORDER_STATUSES, PAYMENT_METHODS } from '../constants/index';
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
