import dotenv from 'dotenv';
import { z } from 'zod';

// Load apps/api/.env into process.env (does nothing in tests or on Render, where vars are set directly).
dotenv.config({ quiet: true });

/**
 * Every environment variable the API needs, with its type and rules.
 * If anything is missing or wrong, the server refuses to start and prints why.
 * That is much better than crashing later at 2 a.m. when the first payment comes in.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// connection string'),

  CORS_ORIGINS: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim().replace(/\/$/, ''))
        .filter(Boolean),
    )
    .pipe(z.array(z.url()).min(1)),

  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Logger isn't set up yet (it needs these values), so plain stderr is correct here.
  process.stderr.write(
    `\n❌ Invalid environment variables:\n${z.prettifyError(parsed.error)}\n\n` +
      `Copy apps/api/.env.example to apps/api/.env and fill it in.\n\n`,
  );
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
