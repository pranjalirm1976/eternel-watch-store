import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { env } from '../config/env';

/**
 * The ONE database client for the whole API.
 * Every module imports this; nothing else in the system (not even the Next.js app)
 * has database credentials. That is how admin and storefront are guaranteed to see the same data.
 *
 * The `pg` adapter uses DATABASE_URL — on Supabase that is the pooled connection (port 6543),
 * which shares a small number of real connections between many requests.
 */
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
