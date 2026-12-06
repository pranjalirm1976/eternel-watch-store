// Shiprocket calls this with tracking updates (Settings → API → Webhooks). The path avoids the
// words Shiprocket refuses in webhook URLs ("shiprocket", "kartrocket", "sr", "kr").
import express, { Router } from 'express';
import { env } from '../../config/env';
import type { Prisma } from '../../generated/prisma/client';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import type { TrackingScan } from '../../lib/shiprocket';
import { safeEqual, sha256 } from '../../lib/tokens';
import { AppError } from '../../utils/AppError';
import { applyTracking } from '../orders/shipping.service';

interface TrackingEvent {
  awb?: string | number;
  current_status?: string;
  shipment_status?: string;
  scans?: TrackingScan[];
}

export function createCourierWebhookRouter() {
  const router = Router();

  router.post('/courier', express.raw({ type: () => true, limit: '200kb' }), async (req, res) => {
    const expected = env.SHIPROCKET_WEBHOOK_TOKEN;
    const given = req.get('x-api-key') ?? '';
    if (!expected || !safeEqual(given, expected)) {
      throw new AppError(401, 'BAD_TOKEN', 'Token check failed');
    }
    const raw: unknown = req.body;
    if (!Buffer.isBuffer(raw)) throw AppError.badRequest('Expected a JSON body');
    let body: TrackingEvent;
    try {
      body = JSON.parse(raw.toString('utf8')) as TrackingEvent;
    } catch {
      throw AppError.badRequest('Expected a JSON body');
    }

    const eventId = sha256(raw.toString('utf8'));
    const key = { provider_eventId: { provider: 'SHIPROCKET' as const, eventId } };
    const record = await prisma.webhookEvent.upsert({
      where: key,
      create: {
        provider: 'SHIPROCKET',
        eventId,
        type: String(body.current_status ?? body.shipment_status ?? 'tracking').slice(0, 60),
        payload: body as unknown as Prisma.InputJsonValue,
      },
      update: {},
    });

    if (!record.processedAt) {
      try {
        const shipment = body.awb
          ? await prisma.shipment.findUnique({ where: { awbCode: String(body.awb) } })
          : null;
        if (shipment) {
          await applyTracking(shipment, {
            currentStatus: body.current_status ?? body.shipment_status ?? null,
            scans: Array.isArray(body.scans) ? body.scans : [],
          });
        }
        await prisma.webhookEvent.update({
          where: key,
          data: { processedAt: new Date(), error: shipment ? null : 'Unknown tracking number' },
        });
      } catch (err) {
        // Shiprocket wants only 200 back; the admin's "Refresh tracking" catches up later.
        logger.error({ err, eventId }, 'Courier update failed');
        await prisma.webhookEvent.update({ where: key, data: { error: String(err) } });
      }
    }
    res.json({ data: { received: true } });
  });

  return router;
}
