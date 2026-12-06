import { describe, expect, it } from 'vitest';
import { formatPaise, gstOnPaise, rupeesToPaise } from './money';
import { phoneSchema, pincodeSchema } from '../schemas/common';

describe('money', () => {
  it('converts rupees to paise without float errors', () => {
    expect(rupeesToPaise('499.99')).toBe(49999);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
  });

  it('formats paise as INR', () => {
    expect(formatPaise(49900)).toBe('₹499');
    expect(formatPaise(123456789)).toBe('₹12,34,567.89'); // Indian digit grouping
    expect(formatPaise(24990)).toBe('₹249.90');
    expect(formatPaise(-5)).toBe('-₹0.05');
  });

  it('calculates GST rounded to the nearest paisa', () => {
    expect(gstOnPaise(49900, 5)).toBe(2495);
    expect(gstOnPaise(99, 18)).toBe(18); // 17.82 → 18
  });
});

describe('Indian address fields', () => {
  it('normalises phone numbers', () => {
    expect(phoneSchema.parse('+91 98765-43210')).toBe('9876543210');
    expect(phoneSchema.safeParse('12345').success).toBe(false);
  });

  it('validates PIN codes', () => {
    expect(pincodeSchema.safeParse('560001').success).toBe(true);
    expect(pincodeSchema.safeParse('060001').success).toBe(false);
  });
});
