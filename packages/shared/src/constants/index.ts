// These lists mirror the enums in apps/api/prisma/schema.prisma.
// The web app can't import Prisma, so it uses these instead.

export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const PAYMENT_METHODS = ['RAZORPAY', 'COD'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Where the order is in its life. */
export const ORDER_STATUSES = [
  'PENDING_PAYMENT', // Razorpay order created, waiting for payment (stock reserved)
  'CONFIRMED', //       paid online, or COD order accepted
  'PROCESSING', //      being packed
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'PAYMENT_FAILED',
  'EXPIRED', //         never paid; reserved stock released
  'RETURN_REQUESTED',
  'RETURNED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Where the money is. Kept separate from OrderStatus because COD is paid AFTER delivery. */
export const PAYMENT_STATUSES = [
  'PENDING',
  'PAID',
  'FAILED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Business rules in one place. */
export const LIMITS = {
  maxCartQuantityPerItem: 10,
  maxCartLines: 50,
  returnWindowDays: 7,
  unpaidOrderTtlMinutes: 30,
  defaultPageSize: 20,
  maxPageSize: 100,
} as const;

/** GST slabs (percent) an admin can pick for a product. GST is added at checkout. */
export const GST_RATES = [0, 5, 12, 18, 28, 40] as const;

/** New products start with this rate: watches are taxed at 18%. */
export const DEFAULT_GST_RATE = 18;

/** Fixed lists, so the same thing is never spelled two ways in the filters. */
export const MOVEMENTS = ['Automatic', 'Hand-wound', 'Quartz', 'Solar'] as const;
export type Movement = (typeof MOVEMENTS)[number];

export const CASE_MATERIALS = [
  'Steel',
  'Black steel',
  'Gold tone',
  'Rose-gold tone',
  'Solid gold',
  'Titanium',
  'Ceramic',
  'Wood',
] as const;
export type CaseMaterial = (typeof CASE_MATERIALS)[number];

export const STRAP_MATERIALS = [
  'Leather',
  'Metal bracelet',
  'Rubber',
  'Fabric',
  'Wood',
  'Chain',
] as const;
export type StrapMaterial = (typeof STRAP_MATERIALS)[number];

/** The "Water resistance" filter: at least this many metres. */
export const WATER_RESISTANCE_STEPS = [30, 50, 100, 200] as const;

export const PRODUCT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** The stock changes an admin can make by hand. Orders create the other reasons. */
export const STOCK_ADJUST_REASONS = ['RESTOCK', 'ADJUSTMENT'] as const;
export type StockReason =
  | (typeof STOCK_ADJUST_REASONS)[number]
  | 'ORDER_RESERVED'
  | 'ORDER_RELEASED'
  | 'ORDER_CANCELLED'
  | 'RETURNED';

export const MAX_CATEGORY_DEPTH = 3;

export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'rating'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const COUPON_TYPES = ['PERCENT', 'FIXED'] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

/** The steps an admin can move an order to by hand. */
export const ADMIN_ORDER_STATUSES = [
  'PROCESSING',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type AdminOrderStatus = (typeof ADMIN_ORDER_STATUSES)[number];

export const RETURN_TYPES = ['REFUND', 'EXCHANGE'] as const;
export type ReturnType = (typeof RETURN_TYPES)[number];

export const RETURN_STATUSES = [
  'REQUESTED', //  waiting for the shop to look at it
  'APPROVED', //   pickup booked, or the customer sends it
  'REJECTED',
  'PICKED_UP', //  on its way back to the shop
  'RECEIVED', //   checked by the shop; refund or replacement next
  'REFUNDED',
  'EXCHANGED', //  replacement sent
  'CANCELLED', //  withdrawn by the customer
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];
/** A request still being worked on. An order has at most one. */
export const OPEN_RETURN_STATUSES: readonly ReturnStatus[] = [
  'REQUESTED',
  'APPROVED',
  'PICKED_UP',
  'RECEIVED',
];

/** Why a customer sends something back; the label is what they see. */
export const RETURN_REASONS = {
  SIZE: 'Wrong case size',
  DAMAGED: 'Damaged or defective',
  WRONG_ITEM: 'Wrong item sent',
  NOT_AS_DESCRIBED: 'Not as described',
  CHANGED_MIND: 'Changed my mind',
  OTHER: 'Something else',
} as const;
export type ReturnReason = keyof typeof RETURN_REASONS;
