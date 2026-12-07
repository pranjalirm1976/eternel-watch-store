// Returns and size exchanges, from the customer's request to the refund or the new size.
//
// REQUESTED → APPROVED (pickup booked, or the customer sends it) → PICKED_UP → RECEIVED
//   → REFUNDED (money back)  or  → EXCHANGED (new size sent).
// REQUESTED or APPROVED can end as REJECTED (by the shop); REQUESTED as CANCELLED (by the customer).
import {
  LIMITS,
  type AdminReturnQuery,
  type AdminReturnRow,
  type ApproveReturnInput,
  type CreateReturnInput,
  type CreateShipmentInput,
  type OrderAddress,
  type ReceiveReturnInput,
  type ReturnableItems,
  type ReturnReason,
} from '@shop/shared';
import {
  exchangeShippedEmail,
  manualRefundSentEmail,
  refundStartedEmail,
  returnApprovedEmail,
  returnRejectedEmail,
  returnRequestedEmail,
} from '../../emails/order.emails';
import type { Prisma, ReturnStatus } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { logger } from '../../lib/logger';
import { sendMail } from '../../lib/mailer';
import { prisma } from '../../lib/prisma';
import * as shiprocket from '../../lib/shiprocket';
import { AppError } from '../../utils/AppError';
import { variantLabel } from './order.mapper';
import { markReturnRequested, settleReturnStatus, withOrderLock } from './order.state';
import { planRefund, recordRefundResult, sendRefund } from './refund.service';
import {
  customerParty,
  LIVE_SHIPMENT,
  nextReference,
  paidPerLine,
  paidPerUnit,
} from './shipping.service';

const DAY_MS = 24 * 60 * 60_000;
/** Requests that came to nothing: their items can be asked for again. */
const VOID: ReturnStatus[] = ['REJECTED', 'CANCELLED'];

type OrderWithReturns = Prisma.OrderGetPayload<{
  include: { items: true; returnRequests: { include: { items: true } }; user: true };
}>;

/**
 * An order with its items and return requests. Two plain queries, one after the other:
 * Prisma runs a nested include as overlapping queries, which a transaction can't take.
 */
async function orderWithReturns(
  db: Prisma.TransactionClient,
  where: Prisma.OrderWhereInput,
): Promise<OrderWithReturns | null> {
  const order = await db.order.findFirst({
    where,
    include: { items: { orderBy: { id: 'asc' } }, user: true },
  });
  if (!order) return null;
  const returnRequests = await db.returnRequest.findMany({
    where: { orderId: order.id },
    include: { items: true },
  });
  return { ...order, returnRequests };
}

/** Units of each order item already in a return or exchange that still stands. */
function unitsTaken(order: OrderWithReturns, type?: 'REFUND' | 'EXCHANGE') {
  const taken = new Map<string, number>();
  for (const request of order.returnRequests) {
    if (VOID.includes(request.status)) continue;
    if (type && request.type !== type) continue;
    for (const item of request.items) {
      taken.set(item.orderItemId, (taken.get(item.orderItemId) ?? 0) + item.quantity);
    }
  }
  return taken;
}

const windowEnds = (deliveredAt: Date) =>
  new Date(deliveredAt.getTime() + LIMITS.returnWindowDays * DAY_MS);

/**
 * What a refund pays back for some units of an item: what was paid for them (GST in, their
 * share of the coupon out). Shipping and the COD fee are kept. Worked out on the running
 * total, so returning 1 + 1 + 1 of 3 gives back exactly what 3 at once would.
 */
export function refundForUnits(linePaid: number, bought: number, before: number, units: number) {
  const upTo = (n: number) => Math.round((linePaid * n) / bought);
  return upTo(before + units) - upTo(before);
}

/** Other sizes of an item, same colour and same price, that could be sent instead. */
async function otherSizes(item: OrderWithReturns['items'][number]) {
  const bought = await prisma.productVariant.findUnique({ where: { id: item.variantId } });
  if (!bought) return [];
  return prisma.productVariant.findMany({
    where: {
      productId: item.productId,
      colorId: bought.colorId,
      id: { not: item.variantId },
      pricePaise: item.unitPricePaise,
      isActive: true,
      product: { status: 'ACTIVE' },
    },
    include: { color: true },
    orderBy: { createdAt: 'asc' },
  });
}

/** For the order page: what can still be sent back, or null when nothing can. */
export async function returnableFor(order: OrderWithReturns): Promise<ReturnableItems | null> {
  if (order.status !== 'DELIVERED' || !order.deliveredAt) return null;
  const until = windowEnds(order.deliveredAt);
  if (until <= new Date()) return null;
  const taken = unitsTaken(order);
  const items = [];
  for (const item of order.items) {
    const quantity = item.quantity - (taken.get(item.id) ?? 0);
    if (quantity <= 0) continue;
    const sizes = (await otherSizes(item)).map((v) => ({
      variantId: v.id,
      label: variantLabel(v),
      inStock: v.stock > 0,
    }));
    items.push({ orderItemId: item.id, quantity, sizes });
  }
  return items.length ? { until: until.toISOString(), items } : null;
}

export async function loadReturnable(orderId: string) {
  const order = await orderWithReturns(prisma, { id: orderId });
  return order ? returnableFor(order) : null;
}

// ── The customer ────────────────────────────────────────────────────────────

export async function requestReturn(userId: string, orderId: string, input: CreateReturnInput) {
  const exchangeOptions = new Map<string, Set<string>>();
  if (input.type === 'EXCHANGE') {
    // Looked up before the lock; the stock itself is checked and held inside it.
    const order = await orderWithReturns(prisma, { id: orderId, userId });
    for (const item of order?.items ?? []) {
      exchangeOptions.set(item.id, new Set((await otherSizes(item)).map((v) => v.id)));
    }
  }

  const order = await withOrderLock(orderId, async (tx) => {
    const order = await orderWithReturns(tx, { id: orderId, userId });
    if (!order) throw AppError.notFound('Order not found');
    if (order.status !== 'DELIVERED' || !order.deliveredAt) {
      throw AppError.conflict(
        order.status === 'RETURN_REQUESTED'
          ? 'This order already has a return or exchange in progress'
          : 'Returns can be asked for once the order is delivered',
      );
    }
    if (windowEnds(order.deliveredAt) <= new Date()) {
      throw AppError.conflict(`Returns close ${LIMITS.returnWindowDays} days after delivery`);
    }

    const taken = unitsTaken(order);
    const refunded = unitsTaken(order, 'REFUND');
    const lines = paidPerLine(order, order.items);
    let refundAmountPaise = 0;
    for (const pick of input.items) {
      const index = order.items.findIndex((i) => i.id === pick.orderItemId);
      const item = order.items[index];
      if (!item) throw AppError.badRequest('That item is not part of this order');
      if (pick.quantity > item.quantity - (taken.get(item.id) ?? 0)) {
        throw AppError.conflict(
          `You can send back at most ${item.quantity - (taken.get(item.id) ?? 0)} of ${item.productTitle}`,
        );
      }
      if (input.type === 'REFUND') {
        refundAmountPaise += refundForUnits(
          lines[index]!,
          item.quantity,
          refunded.get(item.id) ?? 0,
          pick.quantity,
        );
      } else {
        if (!exchangeOptions.get(item.id)?.has(pick.exchangeVariantId!)) {
          throw AppError.badRequest(`That version can't be swapped for ${item.productTitle}`);
        }
        // Hold the new size now, so it can't sell out while the parcel comes back.
        const { count } = await tx.productVariant.updateMany({
          where: { id: pick.exchangeVariantId!, stock: { gte: pick.quantity } },
          data: { stock: { decrement: pick.quantity } },
        });
        if (!count)
          throw AppError.conflict(`The version you chose for ${item.productTitle} is out of stock`);
        await tx.inventoryMovement.create({
          data: {
            variantId: pick.exchangeVariantId!,
            orderId,
            change: -pick.quantity,
            reason: 'ORDER_RESERVED',
            actorId: userId,
            note: 'Held for an exchange',
          },
        });
      }
    }

    await tx.returnRequest.create({
      data: {
        orderId,
        userId,
        type: input.type,
        reason: input.reason,
        customerNote: input.note,
        refundAmountPaise: input.type === 'REFUND' ? refundAmountPaise : null,
        items: {
          create: input.items.map((i) => ({
            orderItemId: i.orderItemId,
            quantity: i.quantity,
            exchangeVariantId: i.exchangeVariantId ?? null,
          })),
        },
      },
    });
    await markReturnRequested(tx, orderId, userId);
    return order;
  });
  sendMail(returnRequestedEmail(order.user.email, order.user.name, order, input.type));
}

/** Gives back the sizes held for an exchange that won't happen. Inside the order lock. */
async function releaseHeldSizes(
  tx: Prisma.TransactionClient,
  request: { id: string; orderId: string; type: string },
  actorId: string,
) {
  if (request.type !== 'EXCHANGE') return;
  const items = await tx.returnItem.findMany({
    where: { returnRequestId: request.id, exchangeVariantId: { not: null } },
  });
  for (const item of items) {
    await tx.productVariant.update({
      where: { id: item.exchangeVariantId! },
      data: { stock: { increment: item.quantity } },
    });
    await tx.inventoryMovement.create({
      data: {
        variantId: item.exchangeVariantId!,
        orderId: request.orderId,
        change: item.quantity,
        reason: 'ORDER_RELEASED',
        actorId,
        note: 'Exchange did not go ahead',
      },
    });
  }
}

export async function cancelMyReturn(userId: string, orderId: string, returnId: string) {
  await withOrderLock(orderId, async (tx) => {
    const request = await tx.returnRequest.findFirst({ where: { id: returnId, orderId, userId } });
    if (!request) throw AppError.notFound('Return not found');
    if (request.status !== 'REQUESTED') {
      throw AppError.conflict('This return has been approved already. Contact us to stop it.');
    }
    await tx.returnRequest.update({ where: { id: returnId }, data: { status: 'CANCELLED' } });
    await releaseHeldSizes(tx, request, userId);
    await settleReturnStatus(tx, orderId, userId, 'Return withdrawn');
  });
}

// ── The shop ────────────────────────────────────────────────────────────────

async function loadRequest(orderId: string, returnId: string) {
  const request = await prisma.returnRequest.findFirst({
    where: { id: returnId, orderId },
    include: {
      items: {
        orderBy: { id: 'asc' },
        include: { orderItem: true, exchangeVariant: { include: { color: true } } },
      },
      order: { include: { items: { orderBy: { id: 'asc' } }, user: true } },
      refunds: true,
      shipments: true,
    },
  });
  if (!request) throw AppError.notFound('Return not found');
  return request;
}
type FullRequest = Awaited<ReturnType<typeof loadRequest>>;

/** Inside the lock: the request is still where the admin saw it. */
async function expectStatus(
  tx: Prisma.TransactionClient,
  returnId: string,
  allowed: ReturnStatus[],
  message: string,
) {
  const current = await tx.returnRequest.findUniqueOrThrow({ where: { id: returnId } });
  if (!allowed.includes(current.status)) throw AppError.conflict(message);
  return current;
}

/** The returned items as a parcel for the courier, valued at what was paid for them. */
function returnParcel(request: FullRequest, reference: string) {
  const prices = paidPerUnit(request.order, request.order.items);
  const items = request.items.map((i) => {
    const n = request.order.items.findIndex((o) => o.id === i.orderItemId);
    return {
      name: [i.orderItem.productTitle, i.orderItem.variantLabel].filter(Boolean).join(' - '),
      sku: i.orderItem.sku,
      units: i.quantity,
      netUnitPaise: prices[n]!,
      gstRate: i.orderItem.gstRate,
    };
  });
  return {
    reference,
    date: new Date(),
    items,
    totalPaise: items.reduce((sum, i) => sum + i.netUnitPaise * i.units, 0),
  };
}

export async function approveReturn(
  actor: Actor,
  orderId: string,
  returnId: string,
  input: ApproveReturnInput,
) {
  const request = await loadRequest(orderId, returnId);
  if (request.status !== 'REQUESTED') throw AppError.conflict('Only a new request can be approved');
  const address = request.order.shippingAddress as unknown as OrderAddress;

  let shipment: Prisma.ShipmentUncheckedCreateInput | null = null;
  if (input.pickup === 'SHIPROCKET') {
    const warehouse = shiprocket.returnWarehouse();
    if (!warehouse) {
      throw AppError.conflict('Return pickups need Shiprocket and the RETURN_ address set up');
    }
    const booked = await shiprocket.bookReturnPickup(
      returnParcel(request, await nextReference(orderId, request.order.orderNumber)),
      customerParty(address, request.order.user.email),
      warehouse,
    );
    shipment = {
      orderId,
      returnRequestId: returnId,
      type: 'RETURN',
      ...booked,
      status: 'PICKUP SCHEDULED',
    };
  } else if (input.pickup === 'MANUAL') {
    shipment = {
      orderId,
      returnRequestId: returnId,
      type: 'RETURN',
      courierName: input.courierName,
      awbCode: input.awbCode,
      trackingUrl: input.trackingUrl,
      status: 'PICKUP SCHEDULED',
    };
  }

  try {
    await withOrderLock(orderId, async (tx) => {
      await expectStatus(
        tx,
        returnId,
        ['REQUESTED'],
        'This request changed meanwhile. Look again.',
      );
      if (
        shipment?.awbCode &&
        (await tx.shipment.findUnique({ where: { awbCode: shipment.awbCode } }))
      ) {
        throw AppError.conflict('Another shipment already has this tracking number');
      }
      if (shipment) await tx.shipment.create({ data: shipment });
      await tx.returnRequest.update({
        where: { id: returnId },
        data: { status: 'APPROVED', adminNote: input.note },
      });
      await audit(actor, 'return.approve', orderId, { returnId, pickup: input.pickup }, tx);
    });
  } catch (err) {
    // Don't leave a courier booked for a return that was not approved.
    if (input.pickup === 'SHIPROCKET' && shipment?.awbCode) {
      await shiprocket
        .cancelShipments([shipment.awbCode])
        .catch((e: unknown) =>
          logger.error({ err: e, awb: shipment?.awbCode }, 'Could not cancel a return pickup'),
        );
    }
    throw err;
  }
  sendMail(
    returnApprovedEmail(
      request.order.user.email,
      request.order.user.name,
      request.order,
      request.type,
      input.pickup,
      shipment
        ? {
            courierName: shipment.courierName ?? null,
            awbCode: shipment.awbCode ?? null,
            trackingUrl: shipment.trackingUrl ?? null,
          }
        : null,
      input.note,
    ),
  );
}

export async function rejectReturn(actor: Actor, orderId: string, returnId: string, note: string) {
  const request = await loadRequest(orderId, returnId);
  if (!['REQUESTED', 'APPROVED'].includes(request.status)) {
    throw AppError.conflict('Items already on their way back cannot be refused here');
  }
  // A booked pickup must not collect a parcel for a refused return.
  const booked = request.shipments.filter(
    (s) => s.type === 'RETURN' && s.status !== 'CANCELLED' && s.shiprocketShipmentId && s.awbCode,
  );
  if (booked.length) await shiprocket.cancelShipments(booked.map((s) => s.awbCode!));

  await withOrderLock(orderId, async (tx) => {
    await expectStatus(
      tx,
      returnId,
      ['REQUESTED', 'APPROVED'],
      'This request changed meanwhile. Look again.',
    );
    await tx.shipment.updateMany({
      where: { returnRequestId: returnId, type: 'RETURN', ...LIVE_SHIPMENT },
      data: { status: 'CANCELLED' },
    });
    await tx.returnRequest.update({
      where: { id: returnId },
      data: { status: 'REJECTED', adminNote: note },
    });
    await releaseHeldSizes(tx, request, actor.id);
    await settleReturnStatus(tx, orderId, actor.id, 'Return refused');
    await audit(actor, 'return.reject', orderId, { returnId, note }, tx);
  });
  sendMail(
    returnRejectedEmail(
      request.order.user.email,
      request.order.user.name,
      request.order,
      request.type,
      note,
    ),
  );
}

/** The parcel is back and checked: restock what can be sold again, then refund. */
export async function receiveReturn(
  actor: Actor,
  orderId: string,
  returnId: string,
  input: ReceiveReturnInput,
) {
  const request = await loadRequest(orderId, returnId);
  const restock = new Map(input.items.map((i) => [i.returnItemId, i.restock]));
  if (restock.size !== request.items.length || request.items.some((i) => !restock.has(i.id))) {
    throw AppError.badRequest('Say for every returned item whether it goes back on sale');
  }

  const refund = await withOrderLock(orderId, async (tx) => {
    await expectStatus(
      tx,
      returnId,
      ['APPROVED', 'PICKED_UP'],
      'Only an approved return can be received',
    );
    for (const item of request.items) {
      if (!restock.get(item.id)) continue;
      await tx.productVariant.update({
        where: { id: item.orderItem.variantId },
        data: { stock: { increment: item.quantity } },
      });
      await tx.inventoryMovement.create({
        data: {
          variantId: item.orderItem.variantId,
          orderId,
          change: item.quantity,
          reason: 'RETURNED',
          actorId: actor.id,
        },
      });
      await tx.returnItem.update({ where: { id: item.id }, data: { restocked: true } });
    }
    const now = new Date();
    await tx.shipment.updateMany({
      where: { returnRequestId: returnId, type: 'RETURN', ...LIVE_SHIPMENT, deliveredAt: null },
      data: { deliveredAt: now },
    });
    await tx.returnRequest.update({
      where: { id: returnId },
      data: {
        status: 'RECEIVED',
        receivedAt: now,
        ...(input.note ? { adminNote: input.note } : {}),
      },
    });
    await audit(
      actor,
      'return.receive',
      orderId,
      { returnId, restock: Object.fromEntries(restock) },
      tx,
    );

    if (request.type !== 'REFUND') return null;
    const amountPaise = request.refundAmountPaise ?? 0;
    if (amountPaise === 0) {
      // Nothing was paid for these items (a full-value coupon): nothing to send.
      await tx.returnRequest.update({ where: { id: returnId }, data: { status: 'REFUNDED' } });
      await settleReturnStatus(tx, orderId, actor.id);
      return null;
    }
    const reason = `Return: ${request.reason}`;
    const payment = await tx.payment.findFirst({
      where: { orderId, status: 'CAPTURED' },
      orderBy: { amountPaise: 'desc' },
    });
    if (payment) {
      const id = await planRefund(tx, payment, reason, actor.id, {
        amountPaise,
        returnRequestId: returnId,
      });
      return { id, online: true, amountPaise };
    }
    // Cash on Delivery: the admin sends it by bank or UPI and records the reference.
    const manual = await tx.refund.create({
      data: {
        orderId,
        returnRequestId: returnId,
        method: 'MANUAL',
        amountPaise,
        reason,
        createdById: actor.id,
      },
    });
    return { id: manual.id, online: false, amountPaise };
  });

  if (refund?.online) {
    await sendRefund(refund.id);
    // If Razorpay refused it, the admin sees it failed and retries; don't tell the customer yet.
    const sent = await prisma.refund.findUniqueOrThrow({ where: { id: refund.id } });
    if (sent.status === 'FAILED') return;
  }
  if (refund) {
    sendMail(
      refundStartedEmail(
        request.order.user.email,
        request.order.user.name,
        request.order,
        refund.amountPaise,
        refund.online,
      ),
    );
  }
}

/** A Cash on Delivery refund the admin has sent by bank or UPI transfer. */
export async function recordManualRefund(
  actor: Actor,
  orderId: string,
  returnId: string,
  reference: string,
) {
  const request = await loadRequest(orderId, returnId);
  const refund = request.refunds.find((r) => r.method === 'MANUAL' && r.status === 'PENDING');
  if (request.status !== 'RECEIVED' || !refund) {
    throw AppError.conflict('There is no bank transfer refund waiting for this return');
  }
  // Only one click can claim it.
  const { count } = await prisma.refund.updateMany({
    where: { id: refund.id, status: 'PENDING' },
    data: { status: 'PROCESSED', reference, processedAt: new Date() },
  });
  if (!count) throw AppError.conflict('This refund was recorded already');
  await recordRefundResult(refund.id, 'PROCESSED', undefined, reference);
  await audit(actor, 'return.refund.manual', orderId, { returnId, refundId: refund.id, reference });
  sendMail(
    manualRefundSentEmail(
      request.order.user.email,
      request.order.user.name,
      request.order,
      refund.amountPaise,
      reference,
    ),
  );
}

/** Sends the new size for an exchange whose returned items have arrived. */
export async function shipExchange(
  actor: Actor,
  orderId: string,
  returnId: string,
  input: CreateShipmentInput,
) {
  const request = await loadRequest(orderId, returnId);
  if (request.type !== 'EXCHANGE' || request.status !== 'RECEIVED') {
    throw AppError.conflict('The replacement is sent once the returned items have been received');
  }
  let data: Prisma.ShipmentUncheckedCreateInput;
  if (input.mode === 'SHIPROCKET') {
    const prices = paidPerUnit(request.order, request.order.items);
    const items = request.items.map((i) => {
      const n = request.order.items.findIndex((o) => o.id === i.orderItemId);
      const variant = i.exchangeVariant!;
      return {
        name: [i.orderItem.productTitle, variantLabel(variant)].filter(Boolean).join(' - '),
        sku: variant.sku,
        units: i.quantity,
        netUnitPaise: prices[n]!,
        gstRate: i.orderItem.gstRate,
      };
    });
    const booked = await shiprocket.bookDelivery(
      {
        reference: await nextReference(orderId, request.order.orderNumber),
        date: new Date(),
        items,
        cod: false, // already paid for
        shippingPaise: 0,
        codFeePaise: 0,
        totalPaise: items.reduce((sum, i) => sum + i.netUnitPaise * i.units, 0),
      },
      customerParty(
        request.order.shippingAddress as unknown as OrderAddress,
        request.order.user.email,
      ),
    );
    data = { orderId, returnRequestId: returnId, ...booked, status: 'PICKUP SCHEDULED' };
  } else {
    data = {
      orderId,
      returnRequestId: returnId,
      courierName: input.courierName,
      awbCode: input.awbCode,
      trackingUrl: input.trackingUrl,
      status: 'Shipped',
      shippedAt: new Date(),
    };
  }

  await withOrderLock(orderId, async (tx) => {
    await expectStatus(tx, returnId, ['RECEIVED'], 'This exchange changed meanwhile. Look again.');
    if (data.awbCode && (await tx.shipment.findUnique({ where: { awbCode: data.awbCode } }))) {
      throw AppError.conflict('Another shipment already has this tracking number');
    }
    await tx.shipment.create({ data });
    // The held sizes now leave the shop: the stock was taken when they were held.
    await tx.returnRequest.update({ where: { id: returnId }, data: { status: 'EXCHANGED' } });
    await settleReturnStatus(tx, orderId, actor.id, 'Replacement sent');
    await audit(
      actor,
      'return.exchange.ship',
      orderId,
      { returnId, mode: input.mode, awbCode: data.awbCode },
      tx,
    );
  });
  sendMail(
    exchangeShippedEmail(request.order.user.email, request.order.user.name, request.order, {
      courierName: data.courierName ?? null,
      awbCode: data.awbCode ?? null,
      trackingUrl: data.trackingUrl ?? null,
    }),
  );
}

export async function listAdminReturns({ page, limit, status }: AdminReturnQuery) {
  const where: Prisma.ReturnRequestWhereInput = { status };
  const [rows, total] = await Promise.all([
    prisma.returnRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: { items: true, order: true, user: true },
    }),
    prisma.returnRequest.count({ where }),
  ]);
  const data: AdminReturnRow[] = rows.map((r) => ({
    id: r.id,
    orderId: r.orderId,
    orderNumber: r.order.orderNumber,
    customerName: r.user.name,
    type: r.type,
    status: r.status,
    reason: r.reason as ReturnReason,
    itemCount: r.items.reduce((sum, i) => sum + i.quantity, 0),
    refundAmountPaise: r.refundAmountPaise,
    createdAt: r.createdAt.toISOString(),
  }));
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
