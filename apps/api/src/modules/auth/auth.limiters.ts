import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../../utils/AppError';

const byIpAndEmail = (req: Request) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${ipKeyGenerator(req.ip ?? '')}|${email}`;
};

function limiter(windowMs: number, limit: number, keyGenerator?: (req: Request) => string) {
  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(AppError.tooManyRequests('Too many attempts. Please wait a few minutes.')),
  });
}

/** A factory, so every app instance (including each test) starts with fresh counters. */
export function createAuthLimiters() {
  const minute = 60_000;
  return {
    /** Guessing one account's password. */
    login: limiter(minute, 5, byIpAndEmail),
    /** One machine trying many accounts. */
    loginPerIp: limiter(15 * minute, 50),
    /** Anything that sends email, so we can't be used to spam an inbox. */
    emailPerAddress: limiter(15 * minute, 5, byIpAndEmail),
    emailPerIp: limiter(15 * minute, 20),
    /** Submitting emailed tokens or the current password. */
    token: limiter(15 * minute, 30),
    /** Each Google sign-in uses two: leaving for Google and coming back. */
    google: limiter(15 * minute, 60),
    /** Renewing a session. A browser needs one every 15 minutes; many can share an address. */
    refresh: limiter(15 * minute, 100),
  };
}
