import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { logger } from '../lib/logger';

/**
 * Logs one line per request and gives every request an id (also sent back as X-Request-Id).
 * When a customer reports an error, the requestId in the error response finds the exact log line.
 */
export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id =
      typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  // Google sends people back with a one-time code in the address; keep it out of the logs.
  serializers: {
    req: (req: { url?: string; query?: unknown }) =>
      req.url?.startsWith('/api/v1/auth/')
        ? { ...req, url: req.url.split('?')[0], query: {} }
        : req,
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  // Health checks run every few seconds; don't flood the logs with them.
  autoLogging: { ignore: (req) => req.url?.startsWith('/api/v1/health') ?? false },
});
