import { randomBytes } from 'node:crypto';
import {
  LIMITS,
  formatPaise,
  type CartView,
  type CheckoutQuote,
  type PaymentMethod,
  type PlaceOrderInput,
} from '@shop/shared';
import { env } from '../../config/env';
import { orderConfirmedEmail } from '../../emails/order.emails';
import type { Prisma } from '../../generated/prisma/client';
import { sendMail } from '../../lib/mailer';
import { couponDiscount, couponProblem, deliveryCharges, lineTaxes } from '../../lib/pricing';
import { prisma } from '../../lib/prisma';
import * as razorpay from '../../lib/razorpay';
import { withUserLock } from '../../lib/user-lock';
import { AppError } from '../../utils/AppError';
import { getCart } from '../cart/cart.service';
import { recordStatus, releaseOrder, withOrderLock } from './order.state';
import { getOrder } from './order.service';
import { settleUnpaidOrder } from './payment.service';

/** Razorpay's smallest payment is ₹1; our database columns hold up to about ₹2.1 crore. */
const MIN_ONLINE_PAISE = 100;
const MAX_ORDER_PAISE = 2_000_000_000;

const totals = (cart: CartView, method: PaymentMethod) => {
  const charges = deliveryCharges(cart.subtotalPaise - cart.discountPaise, method, {
    shippingFeePaise: env.SHIPPING_FEE_PAISE,
    freeShippingAbovePaise: env.FREE_SHIPPING_ABOVE_PAISE,
    codFeePaise: env.COD_FEE_PAISE,
  });
  return {
    ...charges,
    grandTotalPaise: cart.totalPaise + charges.shippingPaise + charges.codFeePaise,
  };
};

export async function checkoutQuote(userId: string, method: PaymentMethod): Promise<CheckoutQuote> {
  const [cart, pending] = await Promise.all([
    getCart(userId),
    prisma.order.findFirst({ where: { userId, status: 'PENDING_PAYMENT' } }),
  ]);
  return {
    ...cart,
    ...totals(cart, method),
    onlinePaymentAvailable: razorpay.onlinePaymentsEnabled(),
    codAvailable: totals(cart, 'COD').grandTotalPaise <= env.COD_MAX_ORDER_PAISE,
    codMaxPaise: env.COD_MAX_ORDER_PAISE,
    pendingOrderId: pending?.id ?? null,
  };
}

const changed = () =>
  new AppError(409, 'CART_CHANGED', 'Your cart or its prices changed. Please check and try again.');

const orderNumber = () =>
  `ORD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(4).toString('hex').toUpperCase()}`;

/** Uses up one coupon redemption, re-checking the limits while holding the coupon's row. */
async function claimCoupon(
  tx: Prisma.TransactionClient,
  userId: string,
  code: string,
  cart: CartView,
) {
  await tx.$queryRaw`SELECT 1 FROM "coupons" WHERE "code" = ${code} FOR UPDATE`;
  const coupon = await tx.coupon.findUnique({ where: { code } });
  const used = coupon
    ? await tx.couponRedemption.count({ where: { couponId: coupon.id, userId } })
    : 0;
  const problem = couponProblem(coupon, cart.subtotalPaise, used);
  if (problem || !coupon) throw new AppError(409, 'COUPON_NOT_USABLE', problem ?? 'Invalid code');
  if (couponDiscount(coupon, cart.subtotalPaise) !== cart.discountPaise) throw changed();
  await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
  return coupon;
}

const findByKey = (userId: string, idempotencyKey: string) =>
  prisma.order.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } } });

/** Checks the cart and, in one transaction, writes the order and takes the stock. */
async function reserveOrder(userId: string, input: PlaceOrderInput) {
  const key = { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } };
  const online = input.paymentMethod === 'RAZORPAY';
  if (online && !razorpay.onlinePaymentsEnabled()) {
    throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payment is not set up yet');
  }

  // Starting again: close any earlier unpaid attempt so it stops holding stock.
  const unpaid = await prisma.order.findMany({
    where: { userId, status: 'PENDING_PAYMENT', NOT: { idempotencyKey: input.idempotencyKey } },
  });
  for (const o of unpaid) await settleUnpaidOrder(o.id, 'CANCELLED', { actorId: userId });

  const cart = await getCart(userId);
  if (cart.lines.length === 0) throw AppError.conflict('Your cart is empty');
  if (cart.lines.some((l) => l.problem)) throw changed();
  if (cart.coupon && !cart.coupon.applied) {
    throw AppError.conflict(`Remove the coupon first: ${cart.coupon.message}`);
  }
  const address = await prisma.address.findFirst({ where: { id: input.addressId, userId } });
  if (!address) throw AppError.notFound('Choose a delivery address');

  const { shippingPaise, codFeePaise, grandTotalPaise } = totals(cart, input.paymentMethod);
  if (grandTotalPaise !== input.expectedTotalPaise) throw changed();
  if (grandTotalPaise > MAX_ORDER_PAISE) throw AppError.conflict('This order is too large');
  if (!online && grandTotalPaise > env.COD_MAX_ORDER_PAISE) {
    throw new AppError(
      409,
      'COD_LIMIT',
      `Cash on Delivery is available up to ${formatPaise(env.COD_MAX_ORDER_PAISE)}. Please pay online.`,
    );
  }
  if (online && grandTotalPaise < MIN_ONLINE_PAISE) {
    throw AppError.conflict('This total is too small to pay online. Choose Cash on Delivery.');
  }

  const taxes = lineTaxes(
    cart.lines.map((l) => ({ subtotalPaise: l.lineSubtotalPaise, gstRate: l.gstRate })),
    cart.discountPaise,
  );

  return withUserLock(userId, async (tx) => {
    const existing = await tx.order.findUnique({ where: key });
    if (existing) return { id: existing.id, created: false };

    // The cart must still be exactly what was priced above.
    const saved = await tx.cart.findUnique({
      where: { userId },
      include: { items: true, coupon: true },
    });
    const quantities = new Map(saved?.items.map((i) => [i.variantId, i.quantity]));
    if (
      !saved ||
      saved.items.length !== cart.lines.length ||
      cart.lines.some((l) => quantities.get(l.variantId) !== l.quantity) ||
      (saved.coupon?.code ?? null) !== (cart.coupon?.code ?? null)
    ) {
      throw changed();
    }
    const variants = await tx.productVariant.findMany({
      where: { id: { in: cart.lines.map((l) => l.variantId) } },
      include: { product: true },
    });
    const byId = new Map(variants.map((v) => [v.id, v]));

    const coupon = cart.coupon ? await claimCoupon(tx, userId, cart.coupon.code, cart) : null;

    const items = cart.lines.map((line, i) => {
      const v = byId.get(line.variantId);
      if (
        !v?.isActive ||
        v.product.status !== 'ACTIVE' ||
        v.pricePaise !== line.unitPricePaise ||
        v.product.gstRate !== line.gstRate
      ) {
        throw changed();
      }
      return {
        variantId: v.id,
        productId: v.productId,
        productTitle: line.title,
        variantLabel: line.variantLabel,
        sku: v.sku,
        imageUrl: line.imageUrl,
        unitPricePaise: line.unitPricePaise,
        quantity: line.quantity,
        gstRate: line.gstRate,
        taxPaise: taxes[i]!,
        lineSubtotalPaise: line.lineSubtotalPaise,
      };
    });

    const status = online ? ('PENDING_PAYMENT' as const) : ('CONFIRMED' as const);
    const order = await tx.order.create({
      data: {
        orderNumber: orderNumber(),
        userId,
        status,
        paymentMethod: input.paymentMethod,
        idempotencyKey: input.idempotencyKey,
        subtotalPaise: cart.subtotalPaise,
        discountPaise: cart.discountPaise,
        shippingPaise,
        codFeePaise,
        taxPaise: cart.taxPaise,
        totalPaise: grandTotalPaise,
        couponId: coupon?.id,
        couponCode: coupon?.code,
        shippingAddress: {
          fullName: address.fullName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          landmark: address.landmark,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
        },
        reservedUntil: online ? new Date(Date.now() + LIMITS.unpaidOrderTtlMinutes * 60_000) : null,
        confirmedAt: online ? null : new Date(),
        items: { create: items },
      },
    });
    await recordStatus(tx, order.id, null, status, userId);
    if (coupon) {
      await tx.couponRedemption.create({
        data: { couponId: coupon.id, userId, orderId: order.id },
      });
    }

    // Take the stock. The condition makes overselling impossible; the fixed order of
    // rows stops two checkouts from deadlocking each other.
    for (const item of [...items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: item.variantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (count !== 1) throw AppError.conflict(`${item.productTitle} just sold out`);
      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          orderId: order.id,
          change: -item.quantity,
          reason: 'ORDER_RESERVED',
        },
      });
    }

    // Online orders keep the cart until the money arrives.
    if (!online) {
      await tx.cartItem.deleteMany({ where: { cartId: saved.id } });
      await tx.cart.update({ where: { id: saved.id }, data: { couponId: null } });
    }
    return { id: order.id, created: true };
  });
}

export async function placeOrder(userId: string, input: PlaceOrderInput) {
  const repeat = await findByKey(userId, input.idempotencyKey);
  if (repeat) return getOrder(repeat.id, userId);

  const { id, created } = await reserveOrder(userId, input).catch(async (err: unknown) => {
    // A double click: the twin request may have emptied the cart while we were checking it.
    const twin = await findByKey(userId, input.idempotencyKey);
    if (!twin) throw err;
    return { id: twin.id, created: false };
  });
  const online = input.paymentMethod === 'RAZORPAY';

  if (created && online) {
    try {
      const order = await prisma.order.findUniqueOrThrow({ where: { id } });
      const remote = await razorpay.createOrder(order.totalPaise, order.orderNumber);
      await prisma.order.update({ where: { id }, data: { razorpayOrderId: remote.id } });
    } catch (err) {
      await withOrderLock(id, (tx) => releaseOrder(tx, id, 'PAYMENT_FAILED'));
      throw err;
    }
  }
  const result = await getOrder(id, userId);
  if (created && !online) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    sendMail(orderConfirmedEmail(user.email, user.name, result));
  }
  return result;
}
