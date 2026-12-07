/**
 * Creates (or promotes) the first admin from ADMIN_EMAIL / ADMIN_PASSWORD, then the sample watches.
 * Admins can never be created through signup. Run: npm run db:seed
 */
import '../src/config/env';
import { z } from 'zod';
import { emailSchema, newPasswordSchema } from '@shop/shared';
import { logger } from '../src/lib/logger';
import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/lib/prisma';
import { removeGarments } from './samples';
import { seedWatches } from './watches';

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

// SAMPLE watches (docs/SAMPLE_PHOTOS.md). On a live site only when asked for, so real customers
// never see them by accident; `npm run db:clear-samples` removes them and sets SEED_SAMPLES=false.
const seedFlag = process.env.SEED_SAMPLES;
if (seedFlag === 'true' || (process.env.NODE_ENV !== 'production' && seedFlag !== 'false')) {
  const garments = await removeGarments(prisma);
  if (garments.deleted.length) {
    logger.info(`Old sample clothing removed: ${garments.deleted.join(', ')}`);
  }
  if (garments.archived.length) {
    logger.info(`Old sample clothing archived (in orders): ${garments.archived.join(', ')}`);
  }
  logger.info(`Sample watches created: ${await seedWatches(prisma)}`);
} else {
  logger.info('Sample watches skipped (SEED_SAMPLES=true adds them)');
}
await prisma.$disconnect();
