import type {
  AdminOrderDetail,
  AdminOrderQuery,
  AdminOrderRow,
  AdminOrderStatus,
  OrderStatus,
  OrderStatusUpdate,
} from '@shop/shared';
import { orderCancelledEmail } from '../../emails/order.emails';
import type { Prisma } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { sendMail } from '../../lib/mailer';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { orderRelations, toDetail, toShipment, toSummary } from './order.mapper';
import { advanceOrder, releaseOrder, withOrderLock } from './order.state';
import { settleUnpaidOrder } from './payment.service';
import { planRefund, sendRefund } from './refund.service';
import { callOffShipments, notifySteps } from './shipping.service';
import { returnWarehouse, shiprocketEnabled } from '../../lib/shiprocket';
import { loadReturnable } from './returns.service';

const pageMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

/** With a userId, someone else's order is simply "not found". */
async function load(id: string, userId?: string) {
  const order = await prisma.order.findFirst({ where: { id, userId }, include: orderRelations });
  if (!order) throw AppError.notFound('Order not found');
  return order;
}

export async function getOrder(id: string, userId?: string) {
  const order = await load(id, userId);
  return toDetail(order, await loadReturnable(order.id));
}

export async function listOrders(userId: string, { page, limit }: { page: number; limit: number }) {
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { items: true },
    }),
    prisma.order.count({ where: { userId } }),
  ]);
  return { data: rows.map(toSummary), meta: pageMeta(page, limit, total) };
}

// ── Cancelling ──────────────────────────────────────────────────────────────

const CUSTOMER_CAN_CANCEL: OrderStatus[] = ['PENDING_PAYMENT', 'CONFIRMED'];
const ADMIN_CAN_CANCEL: OrderStatus[] = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING'];

async function cancel(id: string, allowed: OrderStatus[], actorId: string, reason: string | null) {
  const first = await load(id);
  const refuse = () => AppError.conflict('This order can no longer be cancelled');
  if (!allowed.includes(first.status)) throw refuse();

  if (first.status === 'PENDING_PAYMENT') {
    await settleUnpaidOrder(id, 'CANCELLED', { actorId, reason });
  }
  // A booked courier must not collect a parcel for a cancelled order.
  await callOffShipments(id);
  const refunds = await withOrderLock(id, async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      include: { payments: { where: { status: 'CAPTURED' } } },
    });
    if (order.status === 'CANCELLED') return []; // it was unpaid and is already closed
    if (!allowed.includes(order.status)) throw refuse();
    await releaseOrder(tx, id, 'CANCELLED', { actorId, reason });
    const ids: string[] = [];
    for (const payment of order.payments) {
      ids.push(await planRefund(tx, payment, reason ?? 'Order cancelled', actorId));
    }
    return ids;
  });
  for (const refundId of refunds) await sendRefund(refundId);
  sendMail(orderCancelledEmail(first.user.email, first.user.name, first, refunds.length > 0));
}

export async function cancelMyOrder(userId: string, id: string, reason: string | null) {
  await load(id, userId); // ownership
  await cancel(id, CUSTOMER_CAN_CANCEL, userId, reason);
  return getOrder(id, userId);
}

// ── Admin ───────────────────────────────────────────────────────────────────

const NEXT: Partial<Record<OrderStatus, AdminOrderStatus[]>> = {
  PENDING_PAYMENT: ['CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
};

export async function listAdminOrders({ page, limit, status, q }: AdminOrderQuery) {
  const where: Prisma.OrderWhereInput = {
    status,
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: 'insensitive' } },
            { user: { email: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { items: true, user: true },
    }),
    prisma.order.count({ where }),
  ]);
  const data: AdminOrderRow[] = rows.map((o) => ({
    ...toSummary(o),
    customerName: o.user.name,
    customerEmail: o.user.email,
  }));
  return { data, meta: pageMeta(page, limit, total) };
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail> {
  const order = await load(id);
  const [refunds, payments] = await Promise.all([
    prisma.refund.findMany({ where: { orderId: id }, orderBy: { createdAt: 'asc' } }),
    prisma.payment.findMany({ where: { orderId: id, status: { not: 'FAILED' } } }),
  ]);
  return {
    ...toDetail(order),
    payment: null,
    customer: { name: order.user.name, email: order.user.email },
    refunds: refunds.map((r) => ({
      id: r.id,
      method: r.method,
      reference: r.reference,
      amountPaise: r.amountPaise,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    })),
    razorpayPaymentIds: payments.flatMap((p) => p.razorpayPaymentId ?? []),
    nextStatuses: NEXT[order.status] ?? [],
    shipments: order.shipments.map((s) => ({
      ...toShipment(s),
      labelUrl: s.labelUrl,
      viaShiprocket: s.shiprocketShipmentId !== null,
    })),
    shipping: {
      shiprocket: shiprocketEnabled(),
      canShip:
        ['CONFIRMED', 'PROCESSING'].includes(order.status) &&
        !order.shipments.some((s) => s.type === 'FORWARD' && s.status !== 'CANCELLED'),
      returnPickup: returnWarehouse() !== null,
    },
  };
}

export async function setOrderStatus(
  actor: Actor,
  id: string,
  { status, note }: OrderStatusUpdate,
) {
  if (status === 'CANCELLED') {
    await cancel(id, ADMIN_CAN_CANCEL, actor.id, note);
    await audit(actor, 'order.cancel', id, { note });
    return getAdminOrder(id);
  }
  const steps = await withOrderLock(id, async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) throw AppError.notFound('Order not found');
    if (!NEXT[order.status]?.includes(status)) {
      throw AppError.conflict(`An order that is ${order.status} cannot become ${status}`);
    }
    await audit(actor, 'order.status', id, { status, note }, tx);
    const steps = await advanceOrder(tx, id, status, { actorId: actor.id, note });
    // A parcel sent by hand gets no courier updates: it follows the admin's steps.
    if (status === 'OUT_FOR_DELIVERY' || status === 'DELIVERED') {
      await tx.shipment.updateMany({
        where: {
          orderId: id,
          type: 'FORWARD',
          returnRequestId: null,
          shiprocketShipmentId: null,
          deliveredAt: null,
          status: { not: 'CANCELLED' },
        },
        data:
          status === 'DELIVERED'
            ? { status: 'Delivered', deliveredAt: new Date() }
            : { status: 'Out for delivery' },
      });
    }
    return steps;
  });
  await notifySteps(id, steps);
  return getAdminOrder(id);
}
