import type { CookieOptions, Request, Response } from 'express';
import { env, isProduction } from '../config/env';
import { ACCESS_TTL_SECONDS, REFRESH_TTL_MS, createCsrfToken, isValidCsrfToken } from './tokens';

export const COOKIE = { access: 'access_token', refresh: 'refresh_token', csrf: 'csrf_token' };
/** Cookies only the auth routes need. */
export const AUTH_PATH = '/api/v1/auth';

export const cookieBase: CookieOptions = {
  httpOnly: true, // JavaScript can't read it, so injected scripts can't steal it
  secure: isProduction, // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
};

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(COOKIE.access, accessToken, {
    ...cookieBase,
    path: '/',
    maxAge: ACCESS_TTL_SECONDS * 1000,
  });
  // The refresh token is only ever sent to the auth endpoints.
  res.cookie(COOKIE.refresh, refreshToken, {
    ...cookieBase,
    path: AUTH_PATH,
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(COOKIE.access, { ...cookieBase, path: '/' });
  res.clearCookie(COOKIE.refresh, { ...cookieBase, path: AUTH_PATH });
}

/** Keeps an existing valid CSRF token (so other open tabs keep working), else issues a new one. */
export function ensureCsrfCookie(req: Request, res: Response) {
  const existing: unknown = req.cookies?.[COOKIE.csrf];
  const token =
    typeof existing === 'string' && isValidCsrfToken(existing) ? existing : createCsrfToken();
  // NOT httpOnly on purpose: our own frontend must read it and copy it into a header.
  res.cookie(COOKIE.csrf, token, {
    ...cookieBase,
    httpOnly: false,
    path: '/',
    maxAge: REFRESH_TTL_MS,
  });
  return token;
}
