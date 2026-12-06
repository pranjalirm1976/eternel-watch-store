// CSV downloads for the accountant: every order, and GST per order line.
import type { DateRangeQuery, OrderAddress, OrderExportQuery } from '@shop/shared';
import { prisma } from '../../lib/prisma';
import { paidPerLine } from '../orders/shipping.service';
import { boundsOf, istDay, SOLD } from './analytics.service';

type Cell = string | number | null;

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (=, +, -, @) gets a leading
 * quote mark, so a customer's name can never become a formula on the admin's computer.
 */
function cell(value: Cell) {
  if (value === null) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The byte-order mark: tells Excel the file is UTF-8, so names in any script show correctly. */
const BOM = String.fromCharCode(0xfeff);

export const toCsv = (rows: Cell[][]) =>
  `${BOM}${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

const rupees = (paise: number) => (paise / 100).toFixed(2);

export async function ordersCsv(query: OrderExportQuery) {
  const b = boundsOf(query);
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: b.gte, lt: b.lt }, status: query.status },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      user: { select: { name: true, email: true } },
      items: { select: { quantity: true } },
      refunds: { where: { status: 'PROCESSED' }, select: { amountPaise: true } },
    },
  });
  const rows: Cell[][] = [
    [
      'Order date',
      'Order number',
      'Status',
      'Payment method',
      'Payment status',
      'Customer',
      'Email',
      'City',
      'State',
      'Pincode',
      'Items',
      'Subtotal',
      'Discount',
      'Coupon',
      'GST',
      'Shipping',
      'COD fee',
      'Total',
      'Refunded',
    ],
  ];
  for (const o of orders) {
    const a = o.shippingAddress as unknown as OrderAddress;
    rows.push([
      istDay(o.createdAt),
      o.orderNumber,
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      o.user.name,
      o.user.email,
      a.city,
      a.state,
      a.pincode,
      o.items.reduce((sum, i) => sum + i.quantity, 0),
      rupees(o.subtotalPaise),
      rupees(o.discountPaise),
      o.couponCode,
      rupees(o.taxPaise),
      rupees(o.shippingPaise),
      rupees(o.codFeePaise),
      rupees(o.totalPaise),
      rupees(o.refunds.reduce((sum, r) => sum + r.amountPaise, 0)),
    ]);
  }
  return { csv: toCsv(rows), name: `orders-${b.from}-to-${b.to}.csv` };
}

/**
 * GST per order line, for orders placed in the range and not called off. The taxable value is
 * the price less the line's share of any coupon. Shipping and the COD fee get a row of their
 * own (no GST is charged on them). Refunded units are listed so credit notes can be raised.
 */
export async function gstCsv(query: DateRangeQuery) {
  const b = boundsOf(query);
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: b.gte, lt: b.lt }, status: { in: SOLD } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      items: { orderBy: { id: 'asc' } },
      returnRequests: {
        where: { type: 'REFUND', status: 'REFUNDED' },
        include: { items: true },
      },
    },
  });
  const rows: Cell[][] = [
    [
      'Order date',
      'Order number',
      'Customer state',
      'Product',
      'Variant',
      'SKU',
      'Quantity',
      'GST rate %',
      'Taxable value',
      'GST',
      'Line total',
      'Refunded quantity',
    ],
  ];
  for (const o of orders) {
    const date = istDay(o.createdAt);
    const state = (o.shippingAddress as unknown as OrderAddress).state;
    const lines = paidPerLine(o, o.items);
    const refunded = new Map<string, number>();
    for (const item of o.returnRequests.flatMap((r) => r.items)) {
      refunded.set(item.orderItemId, (refunded.get(item.orderItemId) ?? 0) + item.quantity);
    }
    o.items.forEach((item, n) => {
      const total = lines[n]!;
      rows.push([
        date,
        o.orderNumber,
        state,
        item.productTitle,
        item.variantLabel,
        item.sku,
        item.quantity,
        item.gstRate,
        rupees(total - item.taxPaise),
        rupees(item.taxPaise),
        rupees(total),
        refunded.get(item.id) ?? 0,
      ]);
    });
    const fees = o.shippingPaise + o.codFeePaise;
    if (fees > 0) {
      rows.push([
        date,
        o.orderNumber,
        state,
        'Shipping and Cash on Delivery fee',
        '',
        '',
        1,
        0,
        rupees(fees),
        '0.00',
        rupees(fees),
        0,
      ]);
    }
  }
  return { csv: toCsv(rows), name: `gst-${b.from}-to-${b.to}.csv` };
}
