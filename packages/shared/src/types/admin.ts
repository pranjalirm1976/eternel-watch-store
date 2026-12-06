import type { PaymentMethod } from '../constants/index';
import type { OrderSummary } from './order';

/** India days, both ends included, as YYYY-MM-DD. */
export interface DateRange {
  from: string;
  to: string;
}

export interface SalesTotals {
  /** What customers paid for orders placed in the range: GST, shipping and fees in. */
  salesPaise: number;
  /** Refunds for returned items, sent in the range. */
  refundsPaise: number;
  netSalesPaise: number;
  orders: number;
  units: number;
  averageOrderPaise: number;
  newCustomers: number;
  /** Units of these orders sent back for a refund or exchange. */
  returnedUnits: number;
}

export interface AdminAnalytics {
  range: DateRange;
  /** The same number of days just before, for comparison. */
  previous: DateRange;
  totals: SalesTotals;
  previousTotals: SalesTotals;
  /** Every day of the range, including days without orders. */
  daily: { date: string; orders: number; salesPaise: number }[];
  /** Sales here are the items as paid: GST in, coupon share out. */
  topProducts: {
    productId: string;
    title: string;
    units: number;
    salesPaise: number;
    returnedUnits: number;
  }[];
  categories: { categoryId: string | null; name: string; units: number; salesPaise: number }[];
  payments: { method: PaymentMethod; orders: number; salesPaise: number }[];
}

export interface LowStockRow {
  variantId: string;
  productId: string;
  productTitle: string;
  label: string;
  sku: string;
  stock: number;
  threshold: number;
}

/** Work waiting for the shop. */
export interface AdminAttention {
  toShip: number;
  openReturns: number;
  /** Cash on Delivery refunds waiting for a bank or UPI transfer. */
  manualRefunds: number;
  failedRefunds: number;
  pendingReviews: number;
  lowStock: LowStockRow[];
}

export interface AdminCustomerRow {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  blocked: boolean;
  joinedAt: string;
  orders: number;
  spentPaise: number;
}

export interface AdminCustomerDetail extends AdminCustomerRow {
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  addresses: number;
  reviews: number;
  recentOrders: OrderSummary[];
}

export interface ActivityRow {
  id: string;
  at: string;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entity: string;
  entityId: string;
  changes: unknown;
}
