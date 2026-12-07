import type {
  OrderAddress,
  OrderDetail,
  OrderShipment,
  OrderSummary,
  ReturnableItems,
  ReturnReason,
  ReturnView,
} from '@shop/shared';
import { env } from '../../config/env';
import type { Prisma } from '../../generated/prisma/client';
import * as razorpay from '../../lib/razorpay';

export const orderRelations = {
  items: { orderBy: { id: 'asc' } },
  statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  user: true,
  shipments: {
    orderBy: { createdAt: 'asc' },
    include: { events: { orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }] } },
  },
  returnRequests: {
    orderBy: { createdAt: 'asc' },
    include: {
      items: {
        orderBy: { id: 'asc' },
        include: { orderItem: true, exchangeVariant: { include: { color: true } } },
      },
      refunds: { orderBy: { createdAt: 'desc' } },
    },
  },
} satisfies Prisma.OrderInclude;

export type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderRelations }>;

export const toSummary = (
  o: Prisma.OrderGetPayload<{ include: { items: true } }>,
): OrderSummary => ({
  id: o.id,
  orderNumber: o.orderNumber,
  status: o.status,
  paymentMethod: o.paymentMethod,
  paymentStatus: o.paymentStatus,
  totalPaise: o.totalPaise,
  itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
  createdAt: o.createdAt.toISOString(),
});

export const toShipment = (s: FullOrder['shipments'][number]): OrderShipment => ({
  id: s.id,
  type: s.type,
  forExchange: s.type === 'FORWARD' && s.returnRequestId !== null,
  courierName: s.courierName,
  awbCode: s.awbCode,
  trackingUrl: s.trackingUrl,
  status: s.status,
  shippedAt: s.shippedAt?.toISOString() ?? null,
  deliveredAt: s.deliveredAt?.toISOString() ?? null,
  events: s.events.map((e) => ({
    status: e.status,
    location: e.location,
    description: e.description,
    at: e.occurredAt.toISOString(),
  })),
});

/** "Black / M": how a variant is named everywhere in the shop. */
export const variantLabel = (v: { size: string | null; color: { name: string } | null }) =>
  [v.color?.name, v.size].filter(Boolean).join(' / ');

export const toReturn = (r: FullOrder['returnRequests'][number]): ReturnView => {
  const refund = r.refunds[0];
  return {
    id: r.id,
    type: r.type,
    status: r.status,
    reason: r.reason as ReturnReason,
    customerNote: r.customerNote,
    adminNote: r.adminNote,
    refundAmountPaise: r.refundAmountPaise,
    createdAt: r.createdAt.toISOString(),
    receivedAt: r.receivedAt?.toISOString() ?? null,
    items: r.items.map((i) => ({
      id: i.id,
      orderItemId: i.orderItemId,
      productTitle: i.orderItem.productTitle,
      variantLabel: i.orderItem.variantLabel,
      imageUrl: i.orderItem.imageUrl,
      quantity: i.quantity,
      exchangeLabel: i.exchangeVariant ? variantLabel(i.exchangeVariant) : null,
      restocked: i.restocked,
    })),
    refund: refund
      ? {
          id: refund.id,
          method: refund.method,
          status: refund.status,
          amountPaise: refund.amountPaise,
          reference: refund.reference,
          processedAt: refund.processedAt?.toISOString() ?? null,
        }
      : null,
  };
};

export function toDetail(o: FullOrder, returnable: ReturnableItems | null = null): OrderDetail {
  const address = o.shippingAddress as unknown as OrderAddress;
  const payable =
    o.status === 'PENDING_PAYMENT' &&
    o.razorpayOrderId !== null &&
    o.reservedUntil !== null &&
    o.reservedUntil > new Date();
  return {
    ...toSummary(o),
    demo: env.DEMO_MODE,
    subtotalPaise: o.subtotalPaise,
    discountPaise: o.discountPaise,
    shippingPaise: o.shippingPaise,
    codFeePaise: o.codFeePaise,
    taxPaise: o.taxPaise,
    couponCode: o.couponCode,
    cancelReason: o.cancelReason,
    address,
    items: o.items.map((i) => ({
      id: i.id,
      productTitle: i.productTitle,
      variantLabel: i.variantLabel,
      sku: i.sku,
      imageUrl: i.imageUrl,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      lineSubtotalPaise: i.lineSubtotalPaise,
      gstRate: i.gstRate,
      taxPaise: i.taxPaise,
    })),
    history: o.statusHistory.map((h) => ({ status: h.toStatus, at: h.createdAt.toISOString() })),
    // A cancelled booking is the shop's business, not the customer's.
    shipments: o.shipments.filter((s) => s.status !== 'CANCELLED').map(toShipment),
    returns: o.returnRequests.map(toReturn),
    returnable,
    canCancel: o.status === 'PENDING_PAYMENT' || o.status === 'CONFIRMED',
    payment: payable
      ? {
          keyId: razorpay.publicKeyId(),
          razorpayOrderId: o.razorpayOrderId!,
          amountPaise: o.totalPaise,
          name: address.fullName,
          email: o.user.email,
          contact: address.phone,
        }
      : null,
  };
}
