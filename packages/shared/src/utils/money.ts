// Money is always stored and calculated in PAISE (integers): ₹499.00 = 49900.
// Decimals like 0.1 + 0.2 = 0.30000000000000004 cause real billing bugs; integers don't.

const format = (digits: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const wholeRupees = format(0);
const withPaise = format(2);

/** 49900 → "₹499" ; 49950 → "₹499.50" (never "₹499.5") */
export function formatPaise(paise: number): string {
  return (paise % 100 === 0 ? wholeRupees : withPaise).format(paise / 100);
}

/** "499.50" → 49950. For admin price inputs. Rounds to the nearest paisa. */
export function rupeesToPaise(rupees: number | string): number {
  return Math.round(Number(rupees) * 100);
}

/** GST on an amount, rounded to the nearest paisa. gstRate is a percent, e.g. 18. */
export function gstOnPaise(amountPaise: number, gstRate: number): number {
  return Math.round((amountPaise * gstRate) / 100);
}
