import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';
import { safeEqual } from '../lib/tokens';
import { AppError } from '../utils/AppError';

/**
 * The web server, rendering pages for many visitors from one address, proves itself with
 * the shared INTERNAL_API_KEY. Login and other sensitive routes keep their own limits.
 */
export function isInternalCall(req: Request) {
  const key = req.get('X-Internal-Key');
  return Boolean(env.INTERNAL_API_KEY && key && safeEqual(key, env.INTERNAL_API_KEY));
}

/**
 * Limits how many requests one IP address can make, to slow down abuse and bots.
 * Webhooks are left out: Razorpay and Shiprocket send from a few addresses and prove
 * themselves with a signature or token. Stricter limits guard login and signup.
 *
 * The counts live in memory, which is fine for one server. If we ever run several API
 * instances, we move the store to Redis so they share counts.
 */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 600, // requests per IP per window
  standardHeaders: 'draft-8', // tells clients their remaining quota
  legacyHeaders: false,
  // A call passed on for one visitor (X-Client-IP) counts for that visitor.
  skip: (req) =>
    req.path.startsWith('/api/v1/webhooks/') || (isInternalCall(req) && !req.get('X-Client-IP')),
  handler: (_req, _res, next) => next(AppError.tooManyRequests()),
});
