import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Configuration for the Prisma CLI (migrate, generate, studio).
// Migrations use DIRECT_URL (a non-pooled connection), because schema changes
// need a stable session. The running app uses DATABASE_URL (pooled) — see src/lib/prisma.ts.
//
// We read process.env directly (not Prisma's strict env() helper) so that `prisma generate`,
// which needs no database, still works in CI/Vercel builds where no URL is set.
// `prisma migrate` will still fail loudly if the URL is missing.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
