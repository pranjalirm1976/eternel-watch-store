import { pino } from 'pino';
import { env, isProduction } from '../config/env';

/**
 * Structured JSON logs in production (Render can search them),
 * pretty coloured logs in development.
 * `redact` removes secrets so they never end up in log files.
 */
export const redactedPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.headers["x-internal-key"]', // the web server's key: skips the rate limit
  'req.headers["x-api-key"]', // the courier webhook's token
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.token',
];

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: redactedPaths,
    censor: '[redacted]',
  },
  ...(isProduction || env.LOG_LEVEL === 'silent'
    ? {}
    : {
        transport: { target: 'pino-pretty', options: { colorize: true, ignore: 'pid,hostname' } },
      }),
});
