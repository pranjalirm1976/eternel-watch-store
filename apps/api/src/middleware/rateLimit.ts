import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError';

/**
 * Limits how many requests one IP address can make, to slow down abuse and bots.
 * Stricter limiters for login/signup are added in Phase 2.
 *
 * The counts live in memory, which is fine for one server. If we ever run several API
 * instances, we move the store to Redis so they share counts.
 */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 600, // requests per IP per window
  standardHeaders: 'draft-8', // tells clients their remaining quota
  legacyHeaders: false,
  handler: (_req, _res, next) => next(AppError.tooManyRequests()),
});
