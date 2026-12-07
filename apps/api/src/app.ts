import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { clientIp } from './middleware/clientIp';
import { corsMiddleware } from './middleware/cors';
import { csrfProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { globalRateLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { createCourierWebhookRouter } from './modules/webhooks/courier.webhook';
import { createRazorpayWebhookRouter } from './modules/webhooks/razorpay.webhook';
import { createApiRouter } from './routes';

/**
 * Builds the Express app. Kept separate from server.ts so tests can create the app
 * without opening a real network port.
 *
 * ORDER MATTERS: each request flows through these top to bottom.
 */
export function createApp() {
  const app = express();

  // Don't advertise "X-Powered-By: Express" to attackers.
  app.disable('x-powered-by');

  // Behind Render's proxy, trust exactly N hops so req.ip is the real visitor (for rate limiting).
  app.set('trust proxy', env.TRUST_PROXY);

  // 1. Request id + logging (first, so even rejected requests get logged).
  app.use(requestLogger);

  // 2. Security headers (HSTS, no-sniff, no-referrer, etc.). We only ever answer with data, so
  // a browser that opens an answer as a page may load nothing and frame it nowhere.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      frameguard: { action: 'deny' },
    }),
  );

  // 3. CORS allowlist — which websites may call us from a browser.
  app.use(corsMiddleware);

  // 4. Rate limiting, per visitor.
  app.use(clientIp);
  app.use(globalRateLimiter);

  // Payment webhooks come BEFORE the JSON parser and CSRF check: Razorpay proves itself
  // with a signature over the raw bytes instead.
  app.use('/api/v1/webhooks', createRazorpayWebhookRouter());
  app.use('/api/v1/webhooks', createCourierWebhookRouter());

  // 5. Parse JSON bodies, with a size cap so nobody can send us a 1 GB payload.
  app.use(express.json({ limit: '100kb' }));

  // 6. Read cookies, then block forged cross-site writes.
  app.use(cookieParser());
  app.use(csrfProtection);

  // 7. All real routes live under /api/v1 (v1 lets us ship a v2 later without breaking clients).
  app.use('/api/v1', createApiRouter());

  // 8. Nothing matched → 404, then 9. every error → central handler (must be last).
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
