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
import { attachDummyPhotos, removeRetiredDummy } from './dummy';
import { DUMMY_CATEGORY_SLUGS, seedExtraRanges } from './dummy-catalog';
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

// DUMMY sample hoodies, with the dummy photos in apps/web/public/dummy when present
// (docs/DUMMY_ASSETS.md). On the live site only when asked for, so real customers never see
// them by accident; `npm run db:clear-dummy` removes them and sets SEED_HOODIES=false.
const seedFlag = process.env.SEED_HOODIES;
if (seedFlag === 'true' || (process.env.NODE_ENV !== 'production' && seedFlag !== 'false')) {
  const created = await seedHoodies(prisma);
  logger.info(created ? `Hoodies created: ${created}` : 'Hoodies already there');
  logger.info(`Dummy jeans, shirts and jackets created: ${await seedExtraRanges(prisma)}`);
  // Before "Show on homepage" existed nothing was ticked; give the homepage its 4 dummy slides.
  if (!(await prisma.category.count({ where: { showOnHome: true } }))) {
    await prisma.category.updateMany({
      where: { slug: { in: DUMMY_CATEGORY_SLUGS } },
      data: { showOnHome: true },
    });
  }
  // Earlier seeds added products that only had placeholder drawings; take them out.
  const retired = await removeRetiredDummy(prisma);
  if (retired.deleted.length) logger.info(`Dummy products removed: ${retired.deleted.join(', ')}`);
  if (retired.archived.length) {
    logger.info(`Dummy products archived (in orders): ${retired.archived.join(', ')}`);
  }
  logger.info(`Dummy photos attached: ${await attachDummyPhotos(prisma)}`);
} else {
  logger.info('Dummy products skipped (SEED_HOODIES=true adds them)');
}
await prisma.$disconnect();
