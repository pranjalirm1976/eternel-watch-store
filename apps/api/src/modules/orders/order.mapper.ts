import type { OrderAddress, OrderDetail, OrderSummary } from '@shop/shared';
import type { Prisma } from '../../generated/prisma/client';
import * as razorpay from '../../lib/razorpay';

export const orderRelations = {
  items: { orderBy: { id: 'asc' } },
  statusHistory: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  user: true,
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

export function toDetail(o: FullOrder): OrderDetail {
  const address = o.shippingAddress as unknown as OrderAddress;
  const payable =
    o.status === 'PENDING_PAYMENT' &&
    o.razorpayOrderId !== null &&
    o.reservedUntil !== null &&
    o.reservedUntil > new Date();
  return {
    ...toSummary(o),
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
