import { Router, type Request, type Response } from 'express';
import {
  emailOnlySchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from '@shop/shared';
import { COOKIE, clearAuthCookies, ensureCsrfCookie, setAuthCookies } from '../../lib/cookies';
import { getAuth, requireAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import { toPublicUser } from '../users/user.mapper';
import { createAuthLimiters } from './auth.limiters';
import * as auth from './auth.service';
import { addGoogleRoutes } from './google.routes';

const clientInfo = (req: Request) => ({ ip: req.ip, userAgent: req.get('user-agent') });
const refreshCookie = (req: Request): string | undefined => {
  const value: unknown = req.cookies?.[COOKIE.refresh];
  return typeof value === 'string' ? value : undefined;
};
const message = (res: Response, text: string, status = 200) =>
  res.status(status).json({ data: { message: text } });

export function createAuthRouter() {
  const router = Router();
  const limit = createAuthLimiters();
  const emailLimits = [limit.emailPerIp, limit.emailPerAddress];

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/csrf', (req, res) => {
    res.json({ data: { csrfToken: ensureCsrfCookie(req, res) } });
  });

  router.post('/signup', ...emailLimits, validate({ body: signupSchema }), async (req, res) => {
    await auth.signup(req.body);
    message(res, 'Check your email to finish signing up.', 202);
  });

  router.post(
    '/verify-email',
    limit.token,
    validate({ body: verifyEmailSchema }),
    async (req, res) => {
      await auth.verifyEmail(req.body.token, req.body.password);
      message(res, 'Email verified. You can log in now.');
    },
  );

  router.post(
    '/resend-verification',
    ...emailLimits,
    validate({ body: emailOnlySchema }),
    async (req, res) => {
      await auth.resendVerification(req.body.email);
      message(res, 'If that account needs verification, we sent a new link.');
    },
  );

  router.post(
    '/login',
    limit.loginPerIp,
    limit.login,
    validate({ body: loginSchema }),
    async (req, res) => {
      const session = await auth.login(req.body, clientInfo(req));
      setAuthCookies(res, session.accessToken, session.refreshToken);
      ensureCsrfCookie(req, res);
      res.json({ data: toPublicUser(session.user) });
    },
  );

  addGoogleRoutes(router, limit.google);

  router.post('/refresh', limit.refresh, async (req, res) => {
    const token = refreshCookie(req);
    if (!token) throw new AppError(401, 'SESSION_EXPIRED', 'Please log in again');
    try {
      const session = await auth.refresh(token, clientInfo(req));
      setAuthCookies(res, session.accessToken, session.refreshToken);
      ensureCsrfCookie(req, res);
      res.json({ data: toPublicUser(session.user) });
    } catch (err) {
      // Keep cookies on a race: another tab has just stored good ones.
      if (err instanceof AppError && err.code === 'SESSION_EXPIRED') clearAuthCookies(res);
      throw err;
    }
  });

  // Works even if the access token has already expired.
  router.post('/logout', async (req, res) => {
    await auth.logout(refreshCookie(req));
    clearAuthCookies(res);
    message(res, 'Logged out');
  });

  router.post('/logout-all', requireAuth, async (req, res) => {
    await auth.revokeSessions(getAuth(req).user.id);
    clearAuthCookies(res);
    message(res, 'Logged out on all devices');
  });

  router.post(
    '/forgot-password',
    ...emailLimits,
    validate({ body: emailOnlySchema }),
    async (req, res) => {
      await auth.forgotPassword(req.body.email);
      message(res, 'If that email has an account, we sent a reset link.');
    },
  );

  router.post(
    '/reset-password',
    limit.token,
    validate({ body: resetPasswordSchema }),
    async (req, res) => {
      await auth.resetPassword(req.body.token, req.body.password);
      clearAuthCookies(res);
      message(res, 'Password updated. Please log in.');
    },
  );

  // Who is here? Null for a visitor with no login cookies, which is not an error.
  router.get(
    '/session',
    (req, res, next) => {
      if (req.cookies?.[COOKIE.access] || refreshCookie(req)) return next();
      res.json({ data: null });
    },
    requireAuth,
    (req, res) => {
      res.json({ data: getAuth(req).user });
    },
  );

  router.get('/me', requireAuth, (req, res) => {
    res.json({ data: getAuth(req).user });
  });

  return router;
}
