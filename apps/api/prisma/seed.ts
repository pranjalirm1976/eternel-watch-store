/**
 * Creates (or promotes) the first admin from ADMIN_EMAIL / ADMIN_PASSWORD.
 * Admins can never be created through signup. Run: npm run db:seed
 */
import '../src/config/env';
import { z } from 'zod';
import { emailSchema, newPasswordSchema } from '@shop/shared';
import { logger } from '../src/lib/logger';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/lib/prisma';

const input = z
  .object({ ADMIN_EMAIL: emailSchema, ADMIN_PASSWORD: newPasswordSchema })
  .parse(process.env);

const passwordHash = await hashPassword(input.ADMIN_PASSWORD);
const admin = { passwordHash, role: 'ADMIN' as const, emailVerifiedAt: new Date() };

await prisma.user.upsert({
  where: { email: input.ADMIN_EMAIL },
  create: { email: input.ADMIN_EMAIL, name: 'Store Admin', ...admin },
  update: { ...admin, isBlocked: false },
});
logger.info(`Admin ready: ${input.ADMIN_EMAIL}`);
await prisma.$disconnect();
