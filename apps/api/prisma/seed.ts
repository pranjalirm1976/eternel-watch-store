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
import { attachDummyAssets } from './dummy';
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

// DUMMY sample hoodies, with the dummy photos and 3D models in apps/web/public when present
// (docs/DUMMY_ASSETS.md). On the live site only when asked for, so real customers never see
// them by accident; `npm run db:clear-dummy` removes them and sets SEED_HOODIES=false.
const seedFlag = process.env.SEED_HOODIES;
if (seedFlag === 'true' || (process.env.NODE_ENV !== 'production' && seedFlag !== 'false')) {
  const created = await seedHoodies(prisma);
  logger.info(created ? `Hoodies created: ${created}` : 'Hoodies already there');
  const { photos, models } = await attachDummyAssets(prisma);
  logger.info(`Dummy photos attached: ${photos}, dummy 3D models attached: ${models}`);
} else {
  logger.info('Dummy hoodies skipped (SEED_HOODIES=true adds them)');
}
await prisma.$disconnect();
