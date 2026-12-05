import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { corsMiddleware } from './middleware/cors';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { globalRateLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { apiRouter } from './routes';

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

  // 2. Security headers (HSTS, no-sniff, frame-deny, etc.).
  app.use(helmet());

  // 3. CORS allowlist — which websites may call us from a browser.
  app.use(corsMiddleware);

  // 4. Rate limiting.
  app.use(globalRateLimiter);

  // (Phase 6: payment webhooks mount HERE, before the JSON parser, because signature
  //  verification needs the raw, untouched request body.)

  // 5. Parse JSON bodies, with a size cap so nobody can send us a 1 GB payload.
  app.use(express.json({ limit: '100kb' }));

  // 6. All real routes live under /api/v1 (v1 lets us ship a v2 later without breaking clients).
  app.use('/api/v1', apiRouter);

  // 7. Nothing matched → 404, then 8. every error → central handler (must be last).
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
