import type { Request, RequestHandler } from 'express';
import type { PublicUser, Role } from '@shop/shared';
import { COOKIE } from '../lib/cookies';
import { prisma } from '../lib/prisma';
import { readAccessToken } from '../lib/tokens';
import { toPublicUser } from '../modules/users/user.mapper';
import { AppError } from '../utils/AppError';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: { user: PublicUser; sessionId: string };
    }
  }
}

/**
 * Requires a logged-in user. Besides checking the JWT, it confirms in the database that the
 * session still exists and the account isn't blocked, so logout, password reset and
 * blocking take effect immediately instead of after the token expires.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[COOKIE.access];
  const claims = typeof token === 'string' ? await readAccessToken(token) : null;
  if (!claims) throw AppError.unauthorized();

  const user = await prisma.user.findFirst({
    where: {
      id: claims.userId,
      isBlocked: false,
      refreshTokens: {
        some: { familyId: claims.sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
      },
    },
  });
  if (!user) throw AppError.unauthorized('Your session has ended. Please log in again.');

  req.auth = { user: toPublicUser(user), sessionId: claims.sessionId };
  next();
};

/** Must come after requireAuth. The role is read from the database, never from the client. */
export const requireRole =
  (role: Role): RequestHandler =>
  (req, _res, next) => {
    if (req.auth?.user.role !== role) throw AppError.forbidden();
    next();
  };

/** For handlers behind requireAuth. */
export function getAuth(req: Request) {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}
