import type {
  AdminOrderStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../constants/index';
import type { CartView } from './cart';

export interface CheckoutQuote extends CartView {
  shippingPaise: number;
  codFeePaise: number;
  /** Includes shipping and any Cash on Delivery fee. */
  grandTotalPaise: number;
  onlinePaymentAvailable: boolean;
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

export interface OrderDetail extends OrderSummary {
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
}
