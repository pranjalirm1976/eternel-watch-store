// The second step of an admin login: a 6-digit code sent by email.
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { adminLoginCodeEmail } from '../../emails/auth.emails';
import { env } from '../../config/env';
import type { User } from '../../generated/prisma/client';
import { sendMail } from '../../lib/mailer';
import { prisma } from '../../lib/prisma';
import { safeEqual } from '../../lib/tokens';
import { withUserLock } from '../../lib/user-lock';
import { AppError } from '../../utils/AppError';

const TYPE = 'ADMIN_LOGIN' as const;
const MINUTE = 60_000;
const CODE_TTL_MS = 10 * MINUTE;
const MAX_GUESSES = 5;
/** Together with MAX_GUESSES this caps guessing per account, whatever addresses it comes from. */
const MAX_CODES = 5;
const CODES_WINDOW_MS = 15 * MINUTE;

/** Keyed with our secret: a plain hash of 6 digits could be reversed from a leaked database. */
const codeHash = (id: string, code: string) =>
  createHmac('sha256', env.JWT_ACCESS_SECRET).update(`login-code:${id}:${code}`).digest('hex');

/** Emails a new code and cancels any earlier one. */
export async function sendLoginCode(user: User) {
  const id = randomUUID();
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  await withUserLock(user.id, async (tx) => {
    const recent = await tx.authToken.count({
      where: {
        userId: user.id,
        type: TYPE,
        createdAt: { gt: new Date(Date.now() - CODES_WINDOW_MS) },
      },
    });
    if (recent >= MAX_CODES) {
      throw AppError.tooManyRequests('Too many login codes. Please wait 15 minutes.');
    }
    await tx.authToken.updateMany({
      where: { userId: user.id, type: TYPE, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.authToken.create({
      data: {
        id,
        userId: user.id,
        type: TYPE,
        tokenHash: codeHash(id, code),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });
  });
  sendMail(adminLoginCodeEmail(user.email, user.name, code));
}

/** Uses up the code. Throws unless it is the newest one, in time, and within the guess limit. */
export async function checkLoginCode(userId: string, code: string) {
  const invalid = () =>
    new AppError(401, 'INVALID_LOGIN_CODE', 'That code is wrong or has expired');
  const usable = {
    userId,
    type: TYPE,
    usedAt: null,
    expiresAt: { gt: new Date() },
  };
  const row = await prisma.authToken.findFirst({
    where: usable,
    orderBy: { createdAt: 'desc' },
  });
  if (!row) throw invalid();

  // Count the guess before looking at it, so parallel guesses can't get past the limit.
  const guess = await prisma.authToken.updateMany({
    where: { ...usable, id: row.id, attempts: { lt: MAX_GUESSES } },
    data: { attempts: { increment: 1 } },
  });
  if (guess.count !== 1 || !safeEqual(row.tokenHash, codeHash(row.id, code))) throw invalid();

  const used = await prisma.authToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) throw invalid();
}
