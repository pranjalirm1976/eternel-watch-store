// Everything that happens to money paid online. The browser, Razorpay's webhooks and the
// expiry job all end up in recordCapture, which is safe to call any number of times.
import type { VerifyPaymentInput } from '@shop/shared';
import { orderConfirmedEmail } from '../../emails/order.emails';
import { logger } from '../../lib/logger';
import { sendMail } from '../../lib/mailer';
import { prisma } from '../../lib/prisma';
import * as razorpay from '../../lib/razorpay';
import { AppError } from '../../utils/AppError';
import { recordStatus, releaseOrder, withOrderLock } from './order.state';
import { planRefund, sendRefund } from './refund.service';

type Paid = razorpay.RazorpayPayment;

const paymentData = (orderId: string, p: Paid) => ({
  orderId,
  razorpayOrderId: p.order_id,
  razorpayPaymentId: p.id,
  amountPaise: p.amount,
  currency: p.currency,
  method: p.method ?? null,
  errorCode: p.error_code ?? null,
  errorDescription: p.error_description ?? null,
});

/** Money has arrived. Confirms the order, or sends the money back if it can't be used. */
export async function recordCapture(p: Paid) {
  const found = await prisma.order.findUnique({ where: { razorpayOrderId: p.order_id } });
  if (!found) {
    logger.error({ paymentId: p.id }, 'Payment received for an unknown order');
    return;
  }
  const outcome = await withOrderLock(found.id, async (tx) => {
    const known = await tx.payment.findUnique({ where: { razorpayPaymentId: p.id } });
    if (known?.status === 'CAPTURED' || known?.status === 'REFUNDED') return null;

    const data = { ...paymentData(found.id, p), status: 'CAPTURED' as const };
    const payment = await tx.payment.upsert({
      where: { razorpayPaymentId: p.id },
      create: data,
      update: data,
    });
    const order = await tx.order.findUniqueOrThrow({
      where: { id: found.id },
      include: { items: true, user: true },
    });
    const correct = p.amount === order.totalPaise && p.currency === 'INR';

    if (order.status === 'PENDING_PAYMENT' && correct) {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          confirmedAt: new Date(),
          reservedUntil: null,
        },
      });
      await recordStatus(tx, order.id, order.status, 'CONFIRMED', undefined, 'Paid online');
      const variantIds = order.items.map((i) => i.variantId);
      await tx.cartItem.deleteMany({
        where: { cart: { userId: order.userId }, variantId: { in: variantIds } },
      });
      await tx.cart.updateMany({ where: { userId: order.userId }, data: { couponId: null } });
      return { confirmed: order };
    }

    // Too late (order expired or cancelled), paid twice, or the wrong amount: give it back.
    logger.warn({ orderId: order.id, paymentId: p.id }, 'Refunding a payment we cannot use');
    return { refundId: await planRefund(tx, payment, 'Payment could not be applied to the order') };
  });

  if (outcome?.confirmed) {
    const o = outcome.confirmed;
    sendMail(orderConfirmedEmail(o.user.email, o.user.name, o));
  }
  if (outcome?.refundId) await sendRefund(outcome.refundId);
}

/** A failed attempt is only noted: the customer can try again on the same order. */
export async function recordFailure(p: Paid) {
  const order = await prisma.order.findUnique({ where: { razorpayOrderId: p.order_id } });
  if (!order) return;
  await prisma.payment.createMany({
    data: { ...paymentData(order.id, p), status: 'FAILED' },
    skipDuplicates: true,
  });
}

async function captureIfNeeded(p: Paid) {
  return p.status === 'authorized' ? razorpay.capturePayment(p.id, p.amount) : p;
}

/** Called by the browser straight after paying. Nothing it says is trusted without checks. */
export async function verifyPayment(userId: string, orderId: string, input: VerifyPaymentInput) {
  const order = await prisma.order.findFirst({ where: { id: orderId, userId } });
  if (!order) throw AppError.notFound('Order not found');
  const invalid = () =>
    new AppError(400, 'PAYMENT_NOT_VERIFIED', 'We could not verify that payment');
  if (
    order.razorpayOrderId !== input.razorpay_order_id ||
    !razorpay.isCheckoutSignatureValid(
      input.razorpay_order_id,
      input.razorpay_payment_id,
      input.razorpay_signature,
    )
  ) {
    throw invalid();
  }
  // Ask Razorpay itself what happened.
  const payment = await captureIfNeeded(await razorpay.fetchPayment(input.razorpay_payment_id));
  if (payment.order_id !== order.razorpayOrderId || payment.status !== 'captured') throw invalid();
  await recordCapture(payment);
}

/**
 * Closes an unpaid order. First asks Razorpay whether money actually arrived (the browser
 * may have closed before telling us). If it did, the order is confirmed instead.
 * Throws if Razorpay can't be asked, so we never release stock on a guess.
 */
export async function settleUnpaidOrder(
  orderId: string,
  ending: 'CANCELLED' | 'EXPIRED',
  options: { actorId?: string; reason?: string | null } = {},
) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status !== 'PENDING_PAYMENT') return;
  if (order.razorpayOrderId && razorpay.onlinePaymentsEnabled()) {
    const payments = await razorpay.orderPayments(order.razorpayOrderId);
    const paid = payments.find((p) => p.status === 'captured' || p.status === 'authorized');
    if (paid) return recordCapture(await captureIfNeeded(paid));
  }
  await withOrderLock(orderId, async (tx) => {
    const current = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (current.status === 'PENDING_PAYMENT') await releaseOrder(tx, orderId, ending, options);
  });
}

/** Run every minute: unpaid orders give their stock back. */
export async function expireUnpaidOrders() {
  const due = await prisma.order.findMany({
    where: { status: 'PENDING_PAYMENT', reservedUntil: { lt: new Date() } },
    take: 50,
  });
  for (const order of due) {
    try {
      await settleUnpaidOrder(order.id, 'EXPIRED');
    } catch (err) {
      logger.warn({ err, orderId: order.id }, 'Could not expire order yet');
    }
  }
}
