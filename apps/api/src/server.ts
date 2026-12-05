import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { expireUnpaidOrders } from './modules/orders/payment.service';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`🚀 API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
});

// Every minute, unpaid online orders past their time limit give their stock back.
let expiring = false;
const expiryJob = setInterval(() => {
  if (expiring) return;
  expiring = true;
  expireUnpaidOrders()
    .catch((err: unknown) => logger.error({ err }, 'Expiry job failed'))
    .finally(() => (expiring = false));
}, 60_000);

/**
 * Graceful shutdown: when Render deploys a new version it sends SIGTERM.
 * We stop accepting new requests, let in-flight ones finish (e.g. a payment being saved),
 * close the DB pool, then exit. A hard kill could leave half-finished work.
 */
function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down…`);
  clearInterval(expiryJob);
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Shutdown complete');
    process.exit(0);
  });
  // If something hangs, force exit after 10s.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
});
