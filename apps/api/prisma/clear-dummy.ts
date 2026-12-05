/**
 * Removes the dummy hoodies, photos and models once real products arrive:
 *   npm run db:clear-dummy
 * Then stops `npm run db:seed` from adding them again (SEED_HOODIES=false in apps/api/.env).
 */
import '../src/config/env';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { clearDummy } from './dummy';

if (process.env.NODE_ENV === 'production' && !process.argv.includes('--yes')) {
  logger.error('This is the live database. Run it again with --yes to confirm.');
  process.exit(1);
}

const { deleted, archived, files } = await clearDummy(prisma);
logger.info(
  `Deleted ${deleted.length} dummy products${deleted.length ? `: ${deleted.join(', ')}` : ''}`,
);
if (archived.length) {
  logger.info(`Archived (hidden) because they are in orders: ${archived.join(', ')}`);
}
logger.info(`Removed ${files.length} dummy files from apps/web/public`);

const envFile = resolve(import.meta.dirname, '../.env');
if (existsSync(envFile) && !/^SEED_HOODIES=/m.test(readFileSync(envFile, 'utf8'))) {
  appendFileSync(
    envFile,
    '\n# Dummy hoodies were cleared; stop `npm run db:seed` adding them back.\nSEED_HOODIES=false\n',
  );
  logger.info('Added SEED_HOODIES=false to apps/api/.env');
}
await prisma.$disconnect();
