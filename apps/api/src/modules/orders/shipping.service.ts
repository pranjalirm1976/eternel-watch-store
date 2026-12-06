// Sending orders and following them to the door: booking the courier (Shiprocket, or typed in
// by hand), tracking updates, and the emails at each step.
import type { CreateShipmentInput, OrderAddress } from '@shop/shared';
import {
  orderDeliveredEmail,
  orderOutForDeliveryEmail,
  orderShippedEmail,
} from '../../emails/order.emails';
import type { OrderStatus, Prisma, Shipment } from '../../generated/prisma/client';
import { audit, type Actor } from '../../lib/audit';
import { sendMail } from '../../lib/mailer';
import { shareDiscount } from '../../lib/pricing';
import { prisma } from '../../lib/prisma';
import * as shiprocket from '../../lib/shiprocket';
import { AppError } from '../../utils/AppError';
import { advanceOrder, withOrderLock } from './order.state';

/** A shipment that has not been called off. */
export const LIVE_SHIPMENT = { status: { not: 'CANCELLED' } } satisfies Prisma.ShipmentWhereInput;

const CAN_SHIP: OrderStatus[] = ['CONFIRMED', 'PROCESSING'];

/** Each shipment needs a new Shiprocket order id, even after a cancellation. */
export async function nextReference(orderId: string, orderNumber: string) {
  const count = await prisma.shipment.count({ where: { orderId } });
  return `${orderNumber}-S${count + 1}`;
}

type PricedLine = { lineSubtotalPaise: number; taxPaise: number; quantity: number };

/** What each whole line really cost the customer: GST in, its share of the coupon out. */
export function paidPerLine(order: { discountPaise: number }, items: PricedLine[]) {
  const shares = shareDiscount(
    items.map((i) => i.lineSubtotalPaise),
    order.discountPaise,
  );
  return items.map((i, n) => i.lineSubtotalPaise - (shares[n] ?? 0) + i.taxPaise);
}

/** The same, per unit. */
export function paidPerUnit(order: { discountPaise: number }, items: PricedLine[]) {
  const lines = paidPerLine(order, items);
  return items.map((i, n) => Math.round(lines[n]! / i.quantity));
}

export function customerParty(address: OrderAddress, email: string): shiprocket.Party {
  return {
    name: address.fullName,
    address: address.line1,
    address2: [address.line2, address.landmark].filter(Boolean).join(', '),
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    phone: address.phone,
    email,
  };
}

/** Emails for the delivery steps an order has just passed. Sent after the change is saved. */
export async function notifySteps(orderId: string, steps: OrderStatus[]) {
  if (!steps.length) return;
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      user: true,
      shipments: { where: { type: 'FORWARD', ...LIVE_SHIPMENT }, orderBy: { createdAt: 'desc' } },
    },
  });
  const { email, name } = order.user;
  const last = steps.at(-1);
  // One email for the furthest step: "Delivered" says enough when the courier skipped ahead.
  if (last === 'DELIVERED') sendMail(orderDeliveredEmail(email, name, order));
  else if (last === 'OUT_FOR_DELIVERY') {
    sendMail(orderOutForDeliveryEmail(email, name, order, order.paymentMethod === 'COD'));
  } else if (last === 'SHIPPED') {
    sendMail(orderShippedEmail(email, name, order, order.shipments[0] ?? null));
  }
}

/** Sends an order: books the courier through Shiprocket, or records one typed in by hand. */
export async function createShipment(actor: Actor, orderId: string, input: CreateShipmentInput) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { orderBy: { id: 'asc' } }, user: true },
  });
  if (!order) throw AppError.notFound('Order not found');
  if (!CAN_SHIP.includes(order.status)) {
    throw AppError.conflict('Only a confirmed or packing order can be sent');
  }
  if (await prisma.shipment.count({ where: { orderId, type: 'FORWARD', ...LIVE_SHIPMENT } })) {
    throw AppError.conflict('This order already has a shipment');
  }

  let data: Prisma.ShipmentUncheckedCreateInput;
  let to: OrderStatus;
  if (input.mode === 'SHIPROCKET') {
    const prices = paidPerUnit(order, order.items);
    const booked = await shiprocket.bookDelivery(
      {
        reference: await nextReference(orderId, order.orderNumber),
        date: order.createdAt,
        items: order.items.map((i, n) => ({
          name: [i.productTitle, i.variantLabel].filter(Boolean).join(' - '),
          sku: i.sku,
          units: i.quantity,
          netUnitPaise: prices[n]!,
          gstRate: i.gstRate,
        })),
        cod: order.paymentMethod === 'COD',
        shippingPaise: order.shippingPaise,
        codFeePaise: order.codFeePaise,
        totalPaise: order.totalPaise,
      },
      customerParty(order.shippingAddress as unknown as OrderAddress, order.user.email),
    );
    data = { orderId, ...booked, status: 'PICKUP SCHEDULED' };
    to = 'PROCESSING'; // it ships when the courier picks it up
  } else {
    data = {
      orderId,
      courierName: input.courierName,
      awbCode: input.awbCode,
      trackingUrl: input.trackingUrl,
      status: 'Shipped',
      shippedAt: new Date(),
    };
    to = 'SHIPPED';
  }

  const steps = await withOrderLock(orderId, async (tx) => {
    const current = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!CAN_SHIP.includes(current.status)) {
      throw AppError.conflict('This order changed while it was being sent. Look again.');
    }
    if (data.awbCode && (await tx.shipment.findUnique({ where: { awbCode: data.awbCode } }))) {
      throw AppError.conflict('Another shipment already has this tracking number');
    }
    const shipment = await tx.shipment.create({ data });
    await audit(
      actor,
      'order.ship',
      orderId,
      { shipmentId: shipment.id, mode: input.mode, awbCode: data.awbCode },
      tx,
    );
    return advanceOrder(tx, orderId, to, {
      actorId: actor.id,
      note: data.courierName ? `${data.courierName} ${data.awbCode ?? ''}`.trim() : null,
    });
  });
  await notifySteps(orderId, steps);
}

/**
 * Before cancelling an order, calls off its courier pickup. Throws (and nothing is cancelled)
 * if Shiprocket can't be reached, so a parcel is never collected for a cancelled order.
 */
export async function callOffShipments(orderId: string) {
  const booked = await prisma.shipment.findMany({
    where: { orderId, type: 'FORWARD', ...LIVE_SHIPMENT, shiprocketShipmentId: { not: null } },
  });
  const awbs = booked.flatMap((s) => s.awbCode ?? []);
  if (!awbs.length) return;
  await shiprocket.cancelShipments(awbs);
  await prisma.shipment.updateMany({
    where: { id: { in: booked.map((s) => s.id) } },
    data: { status: 'CANCELLED' },
  });
}

// ── Tracking ────────────────────────────────────────────────────────────────

/** The courier's status words, matched to where the order is. RTO (sent back) changes nothing. */
function stepFor(courierStatus: string): OrderStatus | null {
  const s = courierStatus.toUpperCase().trim();
  if (s.startsWith('RTO') || s.includes('CANCEL')) return null;
  if (s === 'DELIVERED') return 'DELIVERED';
  if (s.includes('OUT FOR DELIVERY')) return 'OUT_FOR_DELIVERY';
  if (/PICKED UP|SHIPPED|IN TRANSIT|IN-TRANSIT|REACHED|DESTINATION|MISROUTED|DELAYED/.test(s)) {
    return 'SHIPPED';
  }
  return null;
}

export interface TrackingUpdate {
  currentStatus: string | null;
  trackUrl?: string | null;
  scans: shiprocket.TrackingScan[];
}

/** "2026-12-06 14:05:00" from Shiprocket is India time. */
function parseIst(date: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/.exec(date.trim());
  if (!m) return null;
  const at = new Date(`${m[1]}T${m[2]!.length === 5 ? `${m[2]}:00` : m[2]}+05:30`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Saves a tracking update for a shipment and moves its order along. Safe to repeat. */
export async function applyTracking(shipment: Shipment, update: TrackingUpdate) {
  for (const scan of update.scans) {
    const at = parseIst(scan.date);
    const status = (scan['sr-status-label'] || scan.activity || scan.status || '').slice(0, 120);
    if (!at || !status) continue;
    await prisma.shipmentEvent.upsert({
      where: { shipmentId_status_occurredAt: { shipmentId: shipment.id, status, occurredAt: at } },
      create: {
        shipmentId: shipment.id,
        status,
        location: scan.location?.slice(0, 200) || null,
        description: scan.activity?.slice(0, 500) || null,
        occurredAt: at,
        raw: scan as unknown as Prisma.InputJsonValue,
      },
      update: {},
    });
  }

  const step = update.currentStatus ? stepFor(update.currentStatus) : null;
  if (shipment.status === 'CANCELLED') return;
  const now = new Date();
  await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      ...(update.currentStatus ? { status: update.currentStatus.slice(0, 60) } : {}),
      ...(update.trackUrl ? { trackingUrl: update.trackUrl } : {}),
      ...(step && step !== 'DELIVERED' && !shipment.shippedAt ? { shippedAt: now } : {}),
      ...(step === 'DELIVERED' && !shipment.deliveredAt
        ? { deliveredAt: now, shippedAt: shipment.shippedAt ?? now }
        : {}),
    },
  });

  if (shipment.type === 'RETURN') {
    // Collected from the customer. The admin marks it received after checking the items.
    if (step && shipment.returnRequestId) {
      await prisma.returnRequest.updateMany({
        where: { id: shipment.returnRequestId, status: 'APPROVED' },
        data: { status: 'PICKED_UP' },
      });
    }
    return;
  }
  // A replacement size, sent after an exchange: the order itself was delivered long ago.
  if (!step || shipment.returnRequestId) return;
  const steps = await withOrderLock(shipment.orderId, (tx) =>
    advanceOrder(tx, shipment.orderId, step, { note: `Courier: ${update.currentStatus}` }),
  );
  await notifySteps(shipment.orderId, steps);
}

/** Asks Shiprocket for the latest tracking now (the admin's "Refresh tracking"). */
export async function refreshTracking(orderId: string, shipmentId: string) {
  const shipment = await prisma.shipment.findFirst({ where: { id: shipmentId, orderId } });
  if (!shipment) throw AppError.notFound('Shipment not found');
  if (!shipment.shiprocketShipmentId || !shipment.awbCode) {
    throw AppError.conflict('Only shipments booked through Shiprocket can be tracked here');
  }
  await applyTracking(shipment, await shiprocket.track(shipment.awbCode));
}
