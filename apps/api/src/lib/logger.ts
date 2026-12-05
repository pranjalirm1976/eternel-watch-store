import { pino } from 'pino';
import { env, isProduction } from '../config/env';

/**
 * Structured JSON logs in production (Render can search them),
 * pretty coloured logs in development.
 * `redact` removes secrets so they never end up in log files.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
    ],
    censor: '[redacted]',
  },
  ...(isProduction || env.LOG_LEVEL === 'silent'
    ? {}
    : {
        transport: { target: 'pino-pretty', options: { colorize: true, ignore: 'pid,hostname' } },
      }),
});
