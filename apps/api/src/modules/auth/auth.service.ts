import { randomUUID } from 'node:crypto';
import type { LoginInput, SignupInput } from '@shop/shared';
import {
  accountExistsEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '../../emails/auth.emails';
import type { AuthTokenType, User } from '../../generated/prisma/client';
import type { GoogleProfile } from '../../lib/google';
import { logger } from '../../lib/logger';
import { sendMail } from '../../lib/mailer';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { REFRESH_TTL_MS, randomToken, sha256, signAccessToken } from '../../lib/tokens';
import { AppError } from '../../utils/AppError';
import { checkLoginCode, sendLoginCode } from './login-code';

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

const HOUR = 60 * 60 * 1000;
type LinkType = Exclude<AuthTokenType, 'ADMIN_LOGIN'>;
const LINK_TTL: Record<LinkType, number> = { EMAIL_VERIFY: 24 * HOUR, PASSWORD_RESET: HOUR };
/** Two tabs refreshing at the same moment is normal, not theft. */
const REFRESH_RACE_GRACE_MS = 10_000;

/** Creates a single-use link token and cancels any older ones of the same type. */
async function createLinkToken(userId: string, type: LinkType) {
  const token = randomToken();
  await prisma.$transaction([
    prisma.authToken.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.authToken.create({
      data: {
        userId,
        type,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + LINK_TTL[type]),
      },
    }),
  ]);
  return token;
}

/** Marks a link token as used. The conditional update means it can only ever succeed once. */
async function consumeLinkToken(token: string, type: LinkType) {
  const tokenHash = sha256(token);
  const { count } = await prisma.authToken.updateMany({
    where: { tokenHash, type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (count !== 1) throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired');
  const row = await prisma.authToken.findUniqueOrThrow({
    where: { tokenHash },
    include: { user: true },
  });
  return row.user;
}

export const revokeSessions = (userId: string, exceptSessionId?: string) =>
  prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { familyId: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });

const revokeFamily = (familyId: string) =>
  prisma.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

async function issueSession(user: User, client: ClientInfo, familyId: string = randomUUID()) {
  const refreshToken = randomToken();
  const row = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      ip: client.ip,
      userAgent: client.userAgent?.slice(0, 300),
    },
  });
  const accessToken = await signAccessToken({
    userId: user.id,
    sessionId: familyId,
    role: user.role,
  });
  return { user, accessToken, refreshToken, rowId: row.id };
}

/**
 * Deliberately gives the same answer whether or not the email is already registered,
 * so this form can't be used to find out who has an account.
 */
export async function signup(input: SignupInput) {
  const passwordHash = await hashPassword(input.password);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });

  if (existing?.emailVerifiedAt) {
    sendMail(accountExistsEmail(existing.email, existing.name));
    return;
  }

  // Signing up again only sends a new link. The password that counts is the one chosen when
  // the link is opened, so nobody can plant theirs on an address they don't own.
  const user = await prisma.user.upsert({
    where: { email: input.email },
    create: { email: input.email, name: input.name, passwordHash },
    update: {},
  });
  const token = await createLinkToken(user.id, 'EMAIL_VERIFY');
  sendMail(verificationEmail(user.email, user.name, token));
}

/** Opening the link proves who owns the address, so this is where the password is set. */
export async function verifyEmail(token: string, password: string) {
  const passwordHash = await hashPassword(password);
  const user = await consumeLinkToken(token, 'EMAIL_VERIFY');
  // An old link must not change the password of an account that is already active.
  await prisma.user.updateMany({
    where: { id: user.id, emailVerifiedAt: null },
    data: { passwordHash, emailVerifiedAt: new Date() },
  });
}

export async function resendVerification(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.emailVerifiedAt) return;
  const token = await createLinkToken(user.id, 'EMAIL_VERIFY');
  sendMail(verificationEmail(user.email, user.name, token));
}

export async function login(input: LoginInput, client: ClientInfo) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordOk = user
    ? await verifyPassword(input.password, user.passwordHash)
    : await burnPasswordCheck(input.password).then(() => false);

  if (!user || !passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
  }
  // These are only revealed to someone who already knows the password.
  if (user.isBlocked) throw new AppError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked');
  if (!user.emailVerifiedAt) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email before logging in');
  }
  if (user.role === 'ADMIN') {
    if (!input.code) {
      await sendLoginCode(user);
      throw new AppError(
        401,
        'LOGIN_CODE_REQUIRED',
        'We emailed you a 6-digit code. Enter it here.',
      );
    }
    await checkLoginCode(user.id, input.code);
  }
  return issueSession(user, client);
}

/**
 * Finds or creates the account for someone Google has just identified. By Google's id first;
 * the email address only counts the first time, to connect an account that already exists.
 */
export async function loginWithGoogle(profile: GoogleProfile, client: ClientInfo) {
  const { googleId, email, name, ownsMailbox } = profile;
  const user =
    (await prisma.user.findUnique({ where: { googleId } })) ??
    (await prisma.user.findUnique({ where: { email } }));

  if (!user) {
    const passwordHash = await hashPassword(randomToken()); // nobody knows it
    const created = await prisma.user.create({
      data: { email, name, googleId, passwordHash, emailVerifiedAt: new Date() },
    });
    return issueSession(created, client);
  }

  if (user.isBlocked) throw new AppError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked');
  // Google must not become a way around the admin's password and emailed code.
  if (user.role === 'ADMIN') {
    throw new AppError(403, 'ADMIN_NEEDS_PASSWORD', 'Admins log in with their password');
  }
  if (user.googleId === googleId) return issueSession(user, client);

  // First time with Google on an existing account. A Google account can keep an outside address
  // (a former employer's, say) long after losing the mailbox, so that is not proof enough.
  if (user.googleId || (user.emailVerifiedAt && !ownsMailbox)) {
    throw new AppError(409, 'USE_PASSWORD', 'Log in with your password');
  }
  const connected = await prisma.user.update({
    where: { id: user.id },
    data: {
      googleId,
      // A sign-up nobody confirmed: its name and password may be someone else's, so drop them.
      ...(user.emailVerifiedAt
        ? {}
        : { name, passwordHash: await hashPassword(randomToken()), emailVerifiedAt: new Date() }),
    },
  });
  return issueSession(connected, client);
}

/** Swaps a refresh token for a new pair ("rotation"), detecting stolen tokens. */
export async function refresh(refreshToken: string, client: ClientInfo) {
  const current = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    include: { user: true },
  });
  const invalid = () => new AppError(401, 'SESSION_EXPIRED', 'Please log in again');
  const race = () => new AppError(409, 'REFRESH_RACE', 'Session was just refreshed. Retry.');

  if (!current) throw invalid();

  if (current.revokedAt) {
    if (!current.replacedById) throw invalid(); // logged out normally
    if (Date.now() - current.revokedAt.getTime() < REFRESH_RACE_GRACE_MS) {
      // Only a race if the session is still alive (not logged out in the meantime).
      const alive = await prisma.refreshToken.count({
        where: { familyId: current.familyId, revokedAt: null },
      });
      throw alive ? race() : invalid();
    }
    // An already-used token came back: someone copied it. End that whole login.
    logger.warn({ userId: current.userId }, 'Refresh token reuse detected');
    await revokeFamily(current.familyId);
    throw invalid();
  }
  if (current.expiresAt <= new Date() || current.user.isBlocked) throw invalid();

  // Create the replacement first so the session is never momentarily "gone",
  // then claim the old token. Only one concurrent request can win the claim.
  const next = await issueSession(current.user, client, current.familyId);
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: current.id, revokedAt: null },
    data: { revokedAt: new Date(), replacedById: next.rowId },
  });
  if (claimed.count !== 1) {
    await prisma.refreshToken.delete({ where: { id: next.rowId } });
    throw race();
  }
  return next;
}

export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) return;
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
  if (row) await revokeFamily(row.familyId);
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.isBlocked) return;
  const token = await createLinkToken(user.id, 'PASSWORD_RESET');
  sendMail(passwordResetEmail(user.email, user.name, token));
}

export async function resetPassword(token: string, password: string) {
  const user = await consumeLinkToken(token, 'PASSWORD_RESET');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      // Opening the emailed link also proves they own the address.
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    },
  });
  await revokeSessions(user.id); // log out every device
  sendMail(passwordChangedEmail(user.email, user.name));
}

export async function changePassword(
  userId: string,
  sessionId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  await revokeSessions(userId, sessionId); // other devices are logged out; this one stays
  sendMail(passwordChangedEmail(user.email, user.name));
}
