// The one place money is added up. The cart uses it now; checkout will use the same
// functions, so the price a shopper sees is the price they pay.
import { formatPaise, gstOnPaise } from '@shop/shared';

export interface PricedLine {
  subtotalPaise: number;
  gstRate: number;
}

export interface CouponTerms {
  type: 'PERCENT' | 'FIXED';
  value: number;
  maxDiscountPaise: number | null;
  minOrderPaise: number;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  isActive: boolean;
}

/** Why this coupon can't be used right now, or null if it can. */
export function couponProblem(
  coupon: CouponTerms | null,
  subtotalPaise: number,
  usedByThisCustomer: number,
  now = new Date(),
): string | null {
  if (!coupon?.isActive || (coupon.startsAt && coupon.startsAt > now)) {
    return 'This code is not valid';
  }
  if (coupon.endsAt && coupon.endsAt <= now) return 'This code has expired';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return 'This code has been fully used';
  }
  if (usedByThisCustomer >= coupon.perUserLimit) return 'You have already used this code';
  if (subtotalPaise < coupon.minOrderPaise) {
    return `Add ${formatPaise(coupon.minOrderPaise - subtotalPaise)} more to use this code`;
  }
  return null;
}

export function couponDiscount(coupon: CouponTerms, subtotalPaise: number) {
  let discount = coupon.value;
  if (coupon.type === 'PERCENT') {
    discount = gstOnPaise(subtotalPaise, coupon.value); // "value percent of", rounded
    if (coupon.maxDiscountPaise !== null) discount = Math.min(discount, coupon.maxDiscountPaise);
  }
  return Math.min(discount, subtotalPaise);
}

/**
 * Splits a discount across lines in proportion to their price. The shares always add up
 * to exactly the discount: leftover paise go to the lines that lost most to rounding.
 */
export function shareDiscount(subtotals: number[], discountPaise: number): number[] {
  const total = subtotals.reduce((a, b) => a + b, 0);
  if (total === 0) return subtotals.map(() => 0);
  const exact = subtotals.map((s) => (discountPaise * s) / total);
  const shares = exact.map(Math.floor);
  const left = discountPaise - shares.reduce((a, b) => a + b, 0);
  exact
    .map((value, i) => ({ i, lost: value - Math.floor(value) }))
    .sort((a, b) => b.lost - a.lost || a.i - b.i)
    .slice(0, left)
    .forEach(({ i }) => (shares[i] = (shares[i] ?? 0) + 1));
  return shares;
}

/** GST is charged on what the customer actually pays, i.e. after the discount. */
export function priceLines(lines: PricedLine[], discountPaise: number) {
  const subtotalPaise = lines.reduce((sum, l) => sum + l.subtotalPaise, 0);
  const discount = Math.min(discountPaise, subtotalPaise);
  const shares = shareDiscount(
    lines.map((l) => l.subtotalPaise),
    discount,
  );
  const taxPaise = lines.reduce(
    (sum, l, i) => sum + gstOnPaise(l.subtotalPaise - (shares[i] ?? 0), l.gstRate),
    0,
  );
  return {
    subtotalPaise,
    discountPaise: discount,
    taxPaise,
    totalPaise: subtotalPaise - discount + taxPaise,
  };
}
