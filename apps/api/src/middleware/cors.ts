import cors from 'cors';
import { env } from '../config/env';

/**
 * CORS = which WEBSITES may call this API from a browser.
 * Only origins in CORS_ORIGINS get the "allowed" headers; the browser blocks everyone else.
 * `credentials: true` lets the browser send our login cookies (needed from Phase 2).
 *
 * Note: CORS protects browsers only. Tools like curl ignore it, which is why every route
 * still checks authentication and validates input.
 */
export const corsMiddleware = cors({
  origin(origin, callback) {
    // No Origin header = not a cross-site browser request (curl, server-to-server, same-origin).
    if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 600, // browsers may cache the preflight answer for 10 minutes
});
