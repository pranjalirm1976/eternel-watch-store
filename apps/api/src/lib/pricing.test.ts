import { describe, expect, it } from 'vitest';
import {
  couponDiscount,
  couponProblem,
  priceLines,
  shareDiscount,
  type CouponTerms,
  deliveryCharges,
  lineTaxes,
} from './pricing';

const coupon = (extra: Partial<CouponTerms> = {}): CouponTerms => ({
  type: 'PERCENT',
  value: 10,
  maxDiscountPaise: null,
  minOrderPaise: 0,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  perUserLimit: 1,
  usedCount: 0,
  isActive: true,
  ...extra,
});

describe('shareDiscount', () => {
  it('never loses or invents a paisa', () => {
    expect(shareDiscount([100, 100, 100], 100)).toEqual([34, 33, 33]);
    expect(shareDiscount([999, 1], 500).reduce((a, b) => a + b)).toBe(500);
    expect(shareDiscount([], 0)).toEqual([]);
  });
});

describe('priceLines', () => {
  it('charges each line its own GST, after the discount', () => {
    const lines = [
      { subtotalPaise: 100_000, gstRate: 5 },
      { subtotalPaise: 100_000, gstRate: 18 },
    ];
    expect(priceLines(lines, 20_000)).toEqual({
      subtotalPaise: 200_000,
      discountPaise: 20_000,
      taxPaise: 4_500 + 16_200,
      totalPaise: 200_700,
    });
  });

  it('never goes below zero', () => {
    expect(priceLines([{ subtotalPaise: 500, gstRate: 18 }], 9_999).totalPaise).toBe(0);
  });
});

describe('coupons', () => {
  it('caps percentage and fixed discounts', () => {
    expect(couponDiscount(coupon(), 100_000)).toBe(10_000);
    expect(couponDiscount(coupon({ maxDiscountPaise: 5_000 }), 100_000)).toBe(5_000);
    expect(couponDiscount(coupon({ type: 'FIXED', value: 50_000 }), 20_000)).toBe(20_000);
  });

  it('explains why a code cannot be used', () => {
    const now = new Date('2026-06-15T00:00:00Z');
    const check = (extra: Partial<CouponTerms>, subtotal = 100_000, used = 0) =>
      couponProblem(coupon(extra), subtotal, used, now);
    expect(check({})).toBeNull();
    expect(couponProblem(null, 1, 0)).toBe('This code is not valid');
    expect(check({ isActive: false })).toBe('This code is not valid');
    expect(check({ startsAt: new Date('2026-07-01') })).toBe('This code is not valid');
    expect(check({ endsAt: now })).toBe('This code has expired');
    expect(check({ usageLimit: 3, usedCount: 3 })).toBe('This code has been fully used');
    expect(check({}, 100_000, 1)).toBe('You have already used this code');
    expect(check({ minOrderPaise: 150_000 })).toBe('Add ₹500 more to use this code');
  });
});

describe('delivery charges', () => {
  const rules = { shippingFeePaise: 4900, freeShippingAbovePaise: 99900, codFeePaise: 3000 };

  it('ships free from the threshold and charges extra only for Cash on Delivery', () => {
    expect(deliveryCharges(99899, 'RAZORPAY', rules)).toEqual({
      shippingPaise: 4900,
      codFeePaise: 0,
    });
    expect(deliveryCharges(99900, 'COD', rules)).toEqual({ shippingPaise: 0, codFeePaise: 3000 });
  });

  it('works out GST line by line after the discount', () => {
    const lines = [
      { subtotalPaise: 10000, gstRate: 5 },
      { subtotalPaise: 10000, gstRate: 18 },
    ];
    expect(lineTaxes(lines, 2000)).toEqual([450, 1620]);
  });
});
