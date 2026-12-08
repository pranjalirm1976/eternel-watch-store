import type { CookieOptions, Request, RequestHandler, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { AUTH_PATH, cookieBase, ensureCsrfCookie, setAuthCookies } from '../../lib/cookies';
import { fetchGoogleProfile, googleAuthorizeUrl, googleEnabled } from '../../lib/google';
import { logger } from '../../lib/logger';
import { randomToken, safeEqual } from '../../lib/tokens';
import { AppError } from '../../utils/AppError';
import { loginWithGoogle } from './auth.service';

const COOKIE_NAME = 'google_login';
const cookieOptions: CookieOptions = { ...cookieBase, path: AUTH_PATH };

/** Remembered by the browser that started, so nobody can finish a sign-in they did not start. */
const pendingSchema = z.object({
  state: z.string().min(20),
  nonce: z.string().min(20),
  verifier: z.string().min(43),
  next: z.string(),
});

function readPending(req: Request) {
  try {
    return pendingSchema.parse(JSON.parse(String(req.cookies?.[COOKIE_NAME])));
  } catch {
    return null;
  }
}

/** Always to our own website. Its pages check `next` before following it. */
const toSite = (res: Response, path: '/login' | '/session', query: Record<string, string>) =>
  res.redirect(`${env.APP_URL}${path}?${new URLSearchParams(query)}`);

const text = (value: unknown, max: number) =>
  typeof value === 'string' && value.length <= max ? value : '';

export function addGoogleRoutes(router: Router, limit: RequestHandler) {
  const ifEnabled: RequestHandler = (_req, _res, next) =>
    next(googleEnabled ? undefined : AppError.notFound('Google sign-in is not set up'));

  router.get('/google', ifEnabled, limit, (req, res) => {
    const pending = {
      state: randomToken(),
      nonce: randomToken(),
      verifier: randomToken(),
      next: text(req.query.next, 500),
    };
    res.cookie(COOKIE_NAME, JSON.stringify(pending), { ...cookieOptions, maxAge: 10 * 60_000 });
    res.redirect(googleAuthorizeUrl(pending));
  });

  router.get('/google/callback', ifEnabled, limit, async (req, res) => {
    const pending = readPending(req);
    res.clearCookie(COOKIE_NAME, cookieOptions); // one try per sign-in
    const next: Record<string, string> = pending?.next ? { next: pending.next } : {};

    const code = text(req.query.code, 2000);
    if (!pending || !safeEqual(text(req.query.state, 200), pending.state) || !code) {
      const cancelled = req.query.error === 'access_denied';
      return toSite(res, '/login', { google: cancelled ? 'cancelled' : 'failed', ...next });
    }
    try {
      const profile = await fetchGoogleProfile(code, pending);
      const session = await loginWithGoogle(profile, {
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });
      setAuthCookies(res, session.accessToken, session.refreshToken);
      ensureCsrfCookie(req, res);
      toSite(res, '/session', next);
    } catch (err) {
      const reason = err instanceof AppError ? GOOGLE_REASONS[err.code] : undefined;
      if (!reason) logger.warn({ err }, 'Google sign-in failed');
      toSite(res, '/login', { google: reason ?? 'failed', ...next });
    }
  });
}

const GOOGLE_REASONS: Record<string, string> = {
  ACCOUNT_BLOCKED: 'blocked',
  ADMIN_NEEDS_PASSWORD: 'admin',
  USE_PASSWORD: 'password',
};
