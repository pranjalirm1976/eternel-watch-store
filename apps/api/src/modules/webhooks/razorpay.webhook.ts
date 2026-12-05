// Razorpay calls this when something happens to a payment, even if the customer's
// browser has closed. Mounted BEFORE the JSON parser: the signature covers the raw bytes.
import express, { Router } from 'express';
import type { Prisma } from '../../generated/prisma/client';
import { sha256 } from '../../lib/tokens';
import { prisma } from '../../lib/prisma';
import * as razorpay from '../../lib/razorpay';
import { AppError } from '../../utils/AppError';
import { recordCapture, recordFailure } from '../orders/payment.service';
import { recordRefundResult } from '../orders/refund.service';

interface Event {
  event: string;
  payload: {
    payment?: { entity: razorpay.RazorpayPayment };
    refund?: { entity: razorpay.RazorpayRefund };
  };
}

async function handle({ event, payload }: Event) {
  const payment = payload.payment?.entity;
  const refund = payload.refund?.entity;
  if ((event === 'payment.captured' || event === 'order.paid') && payment) {
    await recordCapture({ ...payment, status: 'captured' });
  } else if (event === 'payment.failed' && payment) {
    await recordFailure(payment);
  } else if ((event === 'refund.processed' || event === 'refund.failed') && refund) {
    const notes = Array.isArray(refund.notes) ? undefined : refund.notes;
    const row = await prisma.refund.findFirst({
      where: {
        OR: [{ razorpayRefundId: refund.id }, ...(notes?.refundId ? [{ id: notes.refundId }] : [])],
      },
    });
    if (row) {
      const status = event === 'refund.processed' ? 'PROCESSED' : 'FAILED';
      await recordRefundResult(row.id, status, refund.id);
    }
  }
}

export function createRazorpayWebhookRouter() {
  const router = Router();

  router.post('/razorpay', express.raw({ type: () => true, limit: '200kb' }), async (req, res) => {
    const raw: unknown = req.body;
    const signature = req.get('x-razorpay-signature') ?? '';
    if (!Buffer.isBuffer(raw) || !razorpay.isWebhookSignatureValid(raw, signature)) {
      throw new AppError(401, 'BAD_SIGNATURE', 'Signature check failed');
    }
    const body = JSON.parse(raw.toString('utf8')) as Event;
    const eventId = req.get('x-razorpay-event-id') ?? sha256(raw.toString('utf8'));
    const key = { provider_eventId: { provider: 'RAZORPAY' as const, eventId } };

    const record = await prisma.webhookEvent.upsert({
      where: key,
      create: {
        provider: 'RAZORPAY',
        eventId,
        type: body.event,
        payload: body as unknown as Prisma.InputJsonValue,
      },
      update: {},
    });
    if (!record.processedAt) {
      try {
        await handle(body);
        await prisma.webhookEvent.update({
          where: key,
          data: { processedAt: new Date(), error: null },
        });
      } catch (err) {
        await prisma.webhookEvent.update({ where: key, data: { error: String(err) } });
        throw err; // a 500 makes Razorpay send it again later
      }
    }
    res.json({ data: { received: true } });
  });

  return router;
}
