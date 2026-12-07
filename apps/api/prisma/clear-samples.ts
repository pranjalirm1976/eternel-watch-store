/**
 * Removes the sample watches and their photos once real products arrive:
 *   npm run db:clear-samples
 * Then stops `npm run db:seed` from adding them again (SEED_SAMPLES=false in apps/api/.env).
 */
import '../src/config/env';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { clearSamples } from './samples';

if (process.env.NODE_ENV === 'production' && !process.argv.includes('--yes')) {
  logger.error('This is the live database. Run it again with --yes to confirm.');
  process.exit(1);
}

const { deleted, archived, removedPhotos } = await clearSamples(prisma);
logger.info(
  `Deleted ${deleted.length} sample products${deleted.length ? `: ${deleted.join(', ')}` : ''}`,
);
if (archived.length) {
  logger.info(`Archived (hidden) because they are in orders: ${archived.join(', ')}`);
}
if (removedPhotos) logger.info('Removed their photos from apps/web/public/watches');

const envFile = resolve(import.meta.dirname, '../.env');
if (existsSync(envFile) && !/^SEED_SAMPLES=/m.test(readFileSync(envFile, 'utf8'))) {
  appendFileSync(
    envFile,
    '\n# Sample watches were cleared; stop `npm run db:seed` adding them back.\nSEED_SAMPLES=false\n',
  );
  logger.info('Added SEED_SAMPLES=false to apps/api/.env');
}
await prisma.$disconnect();
