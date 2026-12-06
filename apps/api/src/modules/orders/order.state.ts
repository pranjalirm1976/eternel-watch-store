// The only code that moves an order from one state to another.
import type { OrderStatus, Prisma } from '../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';

/** Locks the order row: a payment, a cancellation and the expiry job can't act at once. */
export function withOrderLock<T>(
  orderId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
    return work(tx);
  });
}

export async function recordStatus(
  tx: Prisma.TransactionClient,
  orderId: string,
  fromStatus: OrderStatus | null,
  toStatus: OrderStatus,
  actorId?: string,
  note?: string | null,
) {
  await tx.orderStatusHistory.create({
    data: { orderId, fromStatus, toStatus, actorId, note },
  });
}

type Ending = 'CANCELLED' | 'EXPIRED' | 'PAYMENT_FAILED';

/**
 * Ends an order that won't be fulfilled: puts the stock back and gives the coupon use
 * back. Call inside the order lock, only for an order that is still open.
 */
export async function releaseOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  to: Ending,
  options: { actorId?: string; reason?: string | null } = {},
) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: { orderBy: { variantId: 'asc' } }, couponRedemption: true },
  });
  if (['CANCELLED', 'EXPIRED', 'PAYMENT_FAILED'].includes(order.status)) {
    throw AppError.conflict('This order is already closed');
  }
  for (const item of order.items) {
    await tx.productVariant.update({
      where: { id: item.variantId },
      data: { stock: { increment: item.quantity } },
    });
    await tx.inventoryMovement.create({
      data: {
        variantId: item.variantId,
        orderId,
        change: item.quantity,
        reason: to === 'CANCELLED' ? 'ORDER_CANCELLED' : 'ORDER_RELEASED',
        actorId: options.actorId,
      },
    });
  }
  if (order.couponRedemption) {
    await tx.couponRedemption.delete({ where: { orderId } });
    await tx.coupon.update({
      where: { id: order.couponRedemption.couponId },
      data: { usedCount: { decrement: 1 } },
    });
  }
  await tx.order.update({
    where: { id: orderId },
    data: {
      status: to,
      cancelledAt: new Date(),
      cancelReason: options.reason ?? null,
      reservedUntil: null,
      ...(order.paymentStatus === 'PENDING' && to !== 'CANCELLED'
        ? { paymentStatus: 'FAILED' as const }
        : {}),
    },
  });
  await recordStatus(tx, orderId, order.status, to, options.actorId, options.reason);
}

/** The delivery steps, in order. An order only ever moves forward along them. */
export const FULFILMENT: OrderStatus[] = [
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

/**
 * Moves an open order forward to `to`, recording each step it passes (a courier can report
 * "Delivered" before we ever saw "Out for delivery"). Call inside the order lock.
 * Returns the steps taken; none if the order is already there, past it, or not in delivery.
 */
export async function advanceOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  to: OrderStatus,
  options: { actorId?: string; note?: string | null } = {},
): Promise<OrderStatus[]> {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  const from = FULFILMENT.indexOf(order.status);
  const target = FULFILMENT.indexOf(to);
  if (from < 0 || target <= from) return [];
  const steps = FULFILMENT.slice(from + 1, target + 1);
  const now = new Date();
  await tx.order.update({
    where: { id: orderId },
    data: {
      status: to,
      ...(steps.includes('SHIPPED') && !order.shippedAt ? { shippedAt: now } : {}),
      ...(to === 'DELIVERED'
        ? {
            deliveredAt: now,
            // Cash on Delivery is paid at the door.
            ...(order.paymentMethod === 'COD' ? { paymentStatus: 'PAID' as const } : {}),
          }
        : {}),
    },
  });
  let previous = order.status;
  for (const step of steps) {
    await recordStatus(tx, orderId, previous, step, options.actorId, options.note);
    previous = step;
  }
  return steps;
}

/** A return or exchange still being worked on. An order has at most one. */
export const OPEN_RETURN = ['REQUESTED', 'APPROVED', 'PICKED_UP', 'RECEIVED'] as const;

/**
 * Starts a return: the order shows "return requested" until it is settled.
 * Call inside the order lock.
 */
export async function markReturnRequested(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId?: string,
) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status === 'RETURN_REQUESTED') return;
  await tx.order.update({ where: { id: orderId }, data: { status: 'RETURN_REQUESTED' } });
  await recordStatus(tx, orderId, order.status, 'RETURN_REQUESTED', actorId);
}

/**
 * Once no return is open: RETURNED if every item has been refunded, otherwise back to
 * DELIVERED (an exchange, a refused request, or only some items sent back).
 * Call inside the order lock.
 */
export async function settleReturnStatus(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId?: string,
  note?: string | null,
) {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  if (order.status !== 'RETURN_REQUESTED') return;
  // Loaded on its own: a nested include inside a transaction runs overlapping queries.
  const returnRequests = await tx.returnRequest.findMany({
    where: { orderId },
    include: { items: true },
  });
  if (returnRequests.some((r) => (OPEN_RETURN as readonly string[]).includes(r.status))) return;
  const bought = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const refunded = returnRequests
    .filter((r) => r.type === 'REFUND' && r.status === 'REFUNDED')
    .flatMap((r) => r.items)
    .reduce((sum, i) => sum + i.quantity, 0);
  const to: OrderStatus = refunded >= bought ? 'RETURNED' : 'DELIVERED';
  await tx.order.update({ where: { id: orderId }, data: { status: to } });
  await recordStatus(tx, orderId, order.status, to, actorId, note);
}
