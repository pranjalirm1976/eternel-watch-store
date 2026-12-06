import type { Prisma, RefundStatus } from '../../generated/prisma/client';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import * as razorpay from '../../lib/razorpay';
import { AppError } from '../../utils/AppError';
import { settleReturnStatus, withOrderLock } from './order.state';

/** A crash between saving a refund and sending it leaves it stuck; after this it can be retried. */
const STUCK_AFTER_MS = 5 * 60_000;

/**
 * Writes down that money is owed back: all of the payment, or `amountPaise` of it for a
 * return. Sending it happens after the transaction commits.
 */
export async function planRefund(
  tx: Prisma.TransactionClient,
  payment: { id: string; orderId: string; amountPaise: number },
  reason: string,
  createdById?: string,
  part?: { amountPaise: number; returnRequestId: string },
) {
  const refund = await tx.refund.create({
    data: {
      orderId: payment.orderId,
      paymentId: payment.id,
      method: 'RAZORPAY',
      amountPaise: part?.amountPaise ?? payment.amountPaise,
      returnRequestId: part?.returnRequestId,
      reason,
      createdById,
    },
  });
  return refund.id;
}

/**
 * A closed order whose money has all gone back is "refunded"; a return refunds part of it.
 * (A stray extra payment refunded on an open order does not count: the order is still paid.)
 */
async function updateOrderPaymentStatus(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { refunds: { where: { status: 'PROCESSED' } } },
  });
  const closed = ['CANCELLED', 'EXPIRED', 'PAYMENT_FAILED'].includes(order.status);
  const refunded = order.refunds
    .filter((r) => closed || r.returnRequestId !== null)
    .reduce((sum, r) => sum + r.amountPaise, 0);
  if (refunded === 0) return;
  await prisma.order.update({
    where: { id: orderId },
    data: { paymentStatus: refunded >= order.totalPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
  });
}

export async function recordRefundResult(
  id: string,
  status: RefundStatus,
  razorpayRefundId?: string,
  reference?: string,
) {
  const row = await prisma.refund.update({
    where: { id },
    data: {
      status,
      razorpayRefundId,
      reference,
      processedAt: status === 'PROCESSED' ? new Date() : null,
    },
  });
  if (status === 'PROCESSED' && row.returnRequestId) {
    // The money is back with the customer: the return is done.
    const returnRequestId = row.returnRequestId;
    await withOrderLock(row.orderId, async (tx) => {
      const { count } = await tx.returnRequest.updateMany({
        where: { id: returnRequestId, status: 'RECEIVED' },
        data: { status: 'REFUNDED' },
      });
      if (count) await settleReturnStatus(tx, row.orderId, row.createdById ?? undefined);
    });
  }
  await updateOrderPaymentStatus(row.orderId);
}

const STATUS = { pending: 'PENDING', processed: 'PROCESSED', failed: 'FAILED' } as const;

/**
 * Asks Razorpay to send the money. Safe to repeat: it first looks for a refund already
 * made for this record, so a lost reply can't refund twice. Never throws.
 */
export async function sendRefund(id: string) {
  try {
    const refund = await prisma.refund.findUniqueOrThrow({
      where: { id },
      include: { payment: true },
    });
    const paymentId = refund.payment?.razorpayPaymentId;
    if (refund.status === 'PROCESSED' || !paymentId) return;
    const existing = (await razorpay.paymentRefunds(paymentId)).find(
      (r) => !Array.isArray(r.notes) && r.notes?.refundId === id && r.status !== 'failed',
    );
    const sent = existing ?? (await razorpay.createRefund(paymentId, refund.amountPaise, id));
    await recordRefundResult(id, STATUS[sent.status], sent.id);
  } catch (err) {
    logger.error({ err, refundId: id }, 'Refund failed');
    await recordRefundResult(id, 'FAILED').catch(() => undefined);
  }
}

export async function retryRefund(orderId: string, id: string) {
  // The conditional update means two clicks can't both send it.
  const { count } = await prisma.refund.updateMany({
    where: {
      id,
      orderId,
      OR: [
        { status: 'FAILED' },
        {
          status: 'PENDING',
          razorpayRefundId: null,
          updatedAt: { lt: new Date(Date.now() - STUCK_AFTER_MS) },
        },
      ],
    },
    data: { status: 'PENDING', updatedAt: new Date() },
  });
  if (count !== 1) throw AppError.conflict('This refund cannot be retried right now');
  await sendRefund(id);
}
