import { execSync } from 'node:child_process';

const url = process.env.TEST_DATABASE_URL ?? 'postgresql://shop:shop@localhost:5433/shop_test';

/** Brings the test database up to date once, before any test runs. */
export default function setup() {
  // Safety net: tests delete data, so refuse anything not clearly a test database.
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must point to a database whose name ends with "_test"');
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });
}
