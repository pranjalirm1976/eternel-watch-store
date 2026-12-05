/**
 * Creates (or promotes) the first admin from ADMIN_EMAIL / ADMIN_PASSWORD, then the sample hoodies.
 * Admins can never be created through signup. Run: npm run db:seed
 */
import '../src/config/env';
import { z } from 'zod';
import { emailSchema, newPasswordSchema } from '@shop/shared';
import { logger } from '../src/lib/logger';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/lib/prisma';
import { seedHoodies } from './hoodies';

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

// Sample hoodies with placeholder photos. On the live site only when asked for, so real
// customers never see them by accident.
if (process.env.NODE_ENV !== 'production' || process.env.SEED_HOODIES === 'true') {
  const created = await seedHoodies(prisma);
  logger.info(created ? `Hoodies created: ${created}` : 'Hoodies already there');
} else {
  logger.info('Hoodies skipped in production (set SEED_HOODIES=true to add them)');
}
await prisma.$disconnect();
