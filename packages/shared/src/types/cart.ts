import type { CouponType } from '../constants/index';

export interface CartLine {
  variantId: string;
  productSlug: string;
  title: string;
  /** "Navy / M", or empty for a product with no options. */
  variantLabel: string;
  imageUrl: string | null;
  quantity: number;
  unitPricePaise: number;
  /** For the quantity that can actually be bought; 0 if none can. */
  lineSubtotalPaise: number;
  gstRate: number;
  /** Something the shopper should fix, e.g. "Sold out". */
  problem: string | null;
}

export interface CartCoupon {
  code: string;
  applied: boolean;
  /** Why it isn't applied. */
  message: string | null;
}

/** Everything about a cart, priced by the server just now. */
export interface CartView {
  lines: CartLine[];
  itemCount: number;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  /** Before shipping, which is added at checkout. */
  totalPaise: number;
  coupon: CartCoupon | null;
}

export interface AdminCoupon {
  id: string;
  code: string;
  description: string | null;
  type: CouponType;
  value: number;
  maxDiscountPaise: number | null;
  minOrderPaise: number;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  isActive: boolean;
}
