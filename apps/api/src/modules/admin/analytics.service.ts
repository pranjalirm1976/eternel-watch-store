// Sales figures for the admin dashboard, and the work waiting for the shop.
import type {
  AdminAnalytics,
  AdminAttention,
  DateRange,
  DateRangeQuery,
  SalesTotals,
} from '@shop/shared';
import type { OrderStatus } from '../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import { variantLabel } from '../orders/order.mapper';
import { paidPerLine } from '../orders/shipping.service';

const DAY_MS = 86_400_000;
/** India has one time zone and no daylight saving. */
const IST_MS = 330 * 60_000;

/** Orders that count as sales: placed and not called off (returns are taken off separately). */
export const SOLD: OrderStatus[] = [
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'RETURN_REQUESTED',
  'RETURNED',
];

/** 2026-12-06 for a moment on that day in India. */
export const istDay = (at: Date) => new Date(at.getTime() + IST_MS).toISOString().slice(0, 10);
const startOf = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - IST_MS);
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export interface Bounds extends DateRange {
  gte: Date;
  lt: Date;
  days: number;
}

/** The range asked for, or the last 30 days, as moments: from midnight to the next midnight. */
export function boundsOf({ from, to }: DateRangeQuery): Bounds {
  const end = to ?? (from ? addDays(from, 29) : istDay(new Date()));
  const start = from ?? addDays(end, -29);
  const days = Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1;
  return { from: start, to: end, gte: startOf(start), lt: startOf(addDays(end, 1)), days };
}

const previousOf = (b: Bounds) =>
  boundsOf({ from: addDays(b.from, -b.days), to: addDays(b.from, -1) });

const VOID_RETURN = ['REJECTED', 'CANCELLED'] as const;

function soldOrders(b: Bounds) {
  return prisma.order.findMany({
    where: { status: { in: SOLD }, createdAt: { gte: b.gte, lt: b.lt } },
    select: {
      id: true,
      createdAt: true,
      totalPaise: true,
      discountPaise: true,
      paymentMethod: true,
      items: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          productId: true,
          productTitle: true,
          quantity: true,
          lineSubtotalPaise: true,
          taxPaise: true,
        },
      },
    },
  });
}

/** Units of the range's orders sent back (requests that were not refused or withdrawn). */
function returnedItems(b: Bounds) {
  return prisma.returnItem.findMany({
    where: {
      returnRequest: {
        status: { notIn: [...VOID_RETURN] },
        order: { status: { in: SOLD }, createdAt: { gte: b.gte, lt: b.lt } },
      },
    },
    select: { quantity: true, orderItem: { select: { productId: true } } },
  });
}

async function totalsFor(b: Bounds, preloaded?: Awaited<ReturnType<typeof soldOrders>>) {
  const [orders, returned, refunds, newCustomers] = await Promise.all([
    preloaded ?? soldOrders(b),
    returnedItems(b),
    prisma.refund.aggregate({
      _sum: { amountPaise: true },
      where: {
        status: 'PROCESSED',
        returnRequestId: { not: null },
        processedAt: { gte: b.gte, lt: b.lt },
      },
    }),
    prisma.user.count({ where: { role: 'CUSTOMER', createdAt: { gte: b.gte, lt: b.lt } } }),
  ]);
  const salesPaise = orders.reduce((sum, o) => sum + o.totalPaise, 0);
  const refundsPaise = refunds._sum.amountPaise ?? 0;
  const totals: SalesTotals = {
    salesPaise,
    refundsPaise,
    netSalesPaise: salesPaise - refundsPaise,
    orders: orders.length,
    units: orders.reduce((sum, o) => sum + o.items.reduce((n, i) => n + i.quantity, 0), 0),
    averageOrderPaise: orders.length ? Math.round(salesPaise / orders.length) : 0,
    newCustomers,
    returnedUnits: returned.reduce((sum, r) => sum + r.quantity, 0),
  };
  return { totals, orders, returned };
}

export async function analytics(query: DateRangeQuery): Promise<AdminAnalytics> {
  const range = boundsOf(query);
  const previous = previousOf(range);
  const [{ totals, orders, returned }, before] = await Promise.all([
    totalsFor(range),
    totalsFor(previous),
  ]);

  const daily = new Map<string, { orders: number; salesPaise: number }>();
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) {
    daily.set(day, { orders: 0, salesPaise: 0 });
  }
  const products = new Map<
    string,
    { title: string; units: number; salesPaise: number; returnedUnits: number }
  >();
  const payments = new Map<string, { orders: number; salesPaise: number }>();
  for (const order of orders) {
    const day = daily.get(istDay(order.createdAt));
    if (day) {
      day.orders += 1;
      day.salesPaise += order.totalPaise;
    }
    const pay = payments.get(order.paymentMethod) ?? { orders: 0, salesPaise: 0 };
    pay.orders += 1;
    pay.salesPaise += order.totalPaise;
    payments.set(order.paymentMethod, pay);

    const lines = paidPerLine(order, order.items);
    order.items.forEach((item, n) => {
      const row = products.get(item.productId) ?? {
        title: item.productTitle,
        units: 0,
        salesPaise: 0,
        returnedUnits: 0,
      };
      row.units += item.quantity;
      row.salesPaise += lines[n]!;
      products.set(item.productId, row);
    });
  }
  for (const r of returned) {
    const row = products.get(r.orderItem.productId);
    if (row) row.returnedUnits += r.quantity;
  }

  // Grouped by the product's category today.
  const catalog = await prisma.product.findMany({
    where: { id: { in: [...products.keys()] } },
    select: { id: true, category: { select: { id: true, name: true } } },
  });
  const categoryOf = new Map(catalog.map((p) => [p.id, p.category]));
  const categories = new Map<
    string,
    { categoryId: string | null; name: string; units: number; salesPaise: number }
  >();
  for (const [productId, p] of products) {
    const category = categoryOf.get(productId) ?? null;
    const key = category?.id ?? 'none';
    const row = categories.get(key) ?? {
      categoryId: category?.id ?? null,
      name: category?.name ?? 'Deleted products',
      units: 0,
      salesPaise: 0,
    };
    row.units += p.units;
    row.salesPaise += p.salesPaise;
    categories.set(key, row);
  }

  const bySales = <T extends { salesPaise: number }>(a: T, b: T) => b.salesPaise - a.salesPaise;
  return {
    range: { from: range.from, to: range.to },
    previous: { from: previous.from, to: previous.to },
    totals,
    previousTotals: before.totals,
    daily: [...daily].map(([date, d]) => ({ date, ...d })),
    topProducts: [...products]
      .map(([productId, p]) => ({ productId, ...p }))
      .sort(bySales)
      .slice(0, 10),
    categories: [...categories.values()].sort(bySales),
    payments: (['COD', 'RAZORPAY'] as const).map((method) => ({
      method,
      ...(payments.get(method) ?? { orders: 0, salesPaise: 0 }),
    })),
  };
}

export async function attention(): Promise<AdminAttention> {
  const [toShip, openReturns, manualRefunds, failedRefunds, pendingReviews, low] =
    await Promise.all([
      prisma.order.count({
        where: {
          status: { in: ['CONFIRMED', 'PROCESSING'] },
          shipments: { none: { type: 'FORWARD', status: { not: 'CANCELLED' } } },
        },
      }),
      prisma.returnRequest.count({
        where: { status: { in: ['REQUESTED', 'APPROVED', 'PICKED_UP', 'RECEIVED'] } },
      }),
      prisma.refund.count({ where: { method: 'MANUAL', status: 'PENDING' } }),
      prisma.refund.count({ where: { status: 'FAILED' } }),
      prisma.review.count({ where: { status: 'PENDING' } }),
      prisma.productVariant.findMany({
        where: {
          isActive: true,
          product: { status: 'ACTIVE' },
          stock: { lte: prisma.productVariant.fields.lowStockThreshold },
        },
        include: { product: { select: { title: true } }, color: true },
        orderBy: [{ stock: 'asc' }, { sku: 'asc' }],
        take: 50,
      }),
    ]);
  return {
    toShip,
    openReturns,
    manualRefunds,
    failedRefunds,
    pendingReviews,
    lowStock: low.map((v) => ({
      variantId: v.id,
      productId: v.productId,
      productTitle: v.product.title,
      label: variantLabel(v),
      sku: v.sku,
      stock: v.stock,
      threshold: v.lowStockThreshold,
    })),
  };
}
