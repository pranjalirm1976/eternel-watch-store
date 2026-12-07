import type {
  AdminOrderStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ReturnReason,
  ReturnStatus,
  ReturnType,
} from '../constants/index';
import type { CartView } from './cart';

export interface CheckoutQuote extends CartView {
  /** A demo store: the order is placed without any payment. */
  demo: boolean;
  shippingPaise: number;
  codFeePaise: number;
  /** Includes shipping and any Cash on Delivery fee. */
  grandTotalPaise: number;
  onlinePaymentAvailable: boolean;
  /** False when the order is above codMaxPaise. */
  codAvailable: boolean;
  codMaxPaise: number;
  /** An unpaid order still holding stock, if there is one. */
  pendingOrderId: string | null;
}

/** What the browser needs to open Razorpay's payment window. Contains no secrets. */
export interface RazorpayCheckout {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  name: string;
  email: string;
  contact: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalPaise: number;
  itemCount: number;
  createdAt: string;
}

export interface OrderLine {
  id: string;
  productTitle: string;
  variantLabel: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitPricePaise: number;
  lineSubtotalPaise: number;
  gstRate: number;
  taxPaise: number;
}

export interface OrderAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface ShipmentEventView {
  status: string;
  location: string | null;
  description: string | null;
  at: string;
}

/** A parcel on its way: to the customer (FORWARD) or back to us (RETURN). */
export interface OrderShipment {
  id: string;
  type: 'FORWARD' | 'RETURN';
  /** A replacement size sent for an exchange. */
  forExchange: boolean;
  courierName: string | null;
  awbCode: string | null;
  trackingUrl: string | null;
  /** The courier's own words, e.g. "In Transit". */
  status: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  /** Newest first. */
  events: ShipmentEventView[];
}

export interface AdminShipment extends OrderShipment {
  labelUrl: string | null;
  /** Booked through Shiprocket (tracking updates arrive by themselves). */
  viaShiprocket: boolean;
}

export interface ReturnRefundView {
  id: string;
  /** RAZORPAY goes back to the card or UPI paid with; MANUAL is a bank or UPI transfer. */
  method: 'RAZORPAY' | 'MANUAL';
  status: 'PENDING' | 'PROCESSED' | 'FAILED';
  amountPaise: number;
  reference: string | null;
  processedAt: string | null;
}

export interface ReturnItemView {
  id: string;
  orderItemId: string;
  productTitle: string;
  variantLabel: string;
  imageUrl: string | null;
  quantity: number;
  /** For an exchange: the size being sent instead. */
  exchangeLabel: string | null;
  restocked: boolean;
}

export interface ReturnView {
  id: string;
  type: ReturnType;
  status: ReturnStatus;
  reason: ReturnReason;
  customerNote: string | null;
  /** The shop's message to the customer (e.g. why it was refused). */
  adminNote: string | null;
  /** For a refund: what goes back (items and their GST, less their share of any coupon). */
  refundAmountPaise: number | null;
  createdAt: string;
  receivedAt: string | null;
  items: ReturnItemView[];
  refund: ReturnRefundView | null;
}

/** What the customer may still send back, and until when. */
export interface ReturnableItems {
  until: string;
  items: {
    orderItemId: string;
    quantity: number;
    /** Other sizes of the same item at the same price, for an exchange. */
    sizes: { variantId: string; label: string; inStock: boolean }[];
  }[];
}

export interface OrderDetail extends OrderSummary {
  /** The shop is a demo store: nothing is charged or sent. */
  demo: boolean;
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  taxPaise: number;
  couponCode: string | null;
  cancelReason: string | null;
  address: OrderAddress;
  items: OrderLine[];
  history: { status: OrderStatus; at: string }[];
  shipments: OrderShipment[];
  returns: ReturnView[];
  /** Present while a return or exchange can be asked for. */
  returnable: ReturnableItems | null;
  canCancel: boolean;
  /** Present while an online order is waiting to be paid. */
  payment: RazorpayCheckout | null;
}

export interface AdminOrderRow extends OrderSummary {
  customerName: string;
  customerEmail: string;
}

export interface AdminRefund {
  id: string;
  method: 'RAZORPAY' | 'MANUAL';
  reference: string | null;
  amountPaise: number;
  status: 'PENDING' | 'PROCESSED' | 'FAILED';
  reason: string | null;
  createdAt: string;
}

export interface AdminOrderDetail extends OrderDetail {
  customer: { name: string; email: string };
  refunds: AdminRefund[];
  razorpayPaymentIds: string[];
  nextStatuses: AdminOrderStatus[];
  shipments: AdminShipment[];
  shipping: {
    /** Shiprocket is set up, so "Book courier" is offered. */
    shiprocket: boolean;
    /** The order can be sent now (confirmed or packing, and not already on its way). */
    canShip: boolean;
    /** Shiprocket and the return address are set up, so return pickups can be booked. */
    returnPickup: boolean;
  };
}

export interface AdminReturnRow {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  type: ReturnType;
  status: ReturnStatus;
  reason: ReturnReason;
  itemCount: number;
  refundAmountPaise: number | null;
  createdAt: string;
}
