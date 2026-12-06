// Daily clean-up of records that are no longer needed (and may hold personal data).
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';

const DAY_MS = 86_400_000;
/** Kept a week past expiry, so a stolen refresh token reused just after expiry is still spotted. */
const TOKEN_GRACE_DAYS = 7;
/** Webhook records only guard against repeats; Razorpay and Shiprocket retry for days, not months. */
const WEBHOOK_KEEP_DAYS = 180;

export async function housekeeping(now = new Date()) {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const [sessions, links, webhooks] = await Promise.all([
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: ago(TOKEN_GRACE_DAYS) } } }),
    prisma.authToken.deleteMany({ where: { expiresAt: { lt: ago(TOKEN_GRACE_DAYS) } } }),
    prisma.webhookEvent.deleteMany({ where: { createdAt: { lt: ago(WEBHOOK_KEEP_DAYS) } } }),
  ]);
  const removed = { sessions: sessions.count, links: links.count, webhooks: webhooks.count };
  logger.info(removed, 'Housekeeping done');
  return removed;
}
