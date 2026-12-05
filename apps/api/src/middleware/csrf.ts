import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { COOKIE } from '../lib/cookies';
import { isValidCsrfToken, safeEqual } from '../lib/tokens';
import { AppError } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Stops other websites from making your logged-in browser change things here.
 * Every POST/PUT/PATCH/DELETE must pass BOTH:
 *   1. if the browser sent an Origin header, it must be on our allowlist;
 *   2. the X-CSRF-Token header must equal the signed csrf_token cookie.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  const cookie: unknown = req.cookies?.[COOKIE.csrf];
  const header = req.get('x-csrf-token');

  const ok =
    (!origin || env.CORS_ORIGINS.includes(origin)) &&
    typeof cookie === 'string' &&
    typeof header === 'string' &&
    safeEqual(cookie, header) &&
    isValidCsrfToken(cookie);

  if (!ok) {
    return next(new AppError(403, 'CSRF_FAILED', 'Security check failed. Refresh and try again.'));
  }
  next();
};
