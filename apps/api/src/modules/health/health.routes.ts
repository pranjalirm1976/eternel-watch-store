import { Router } from 'express';
import type { ApiSuccess, HealthStatus } from '@shop/shared';
import { prisma } from '../../lib/prisma';

export const healthRouter = Router();

/**
 * GET /api/v1/health — "liveness": is the process running?
 * Render pings this. It does NOT touch the database, so a short DB blip
 * doesn't make Render restart a perfectly healthy server.
 */
healthRouter.get('/', (_req, res) => {
  const body: ApiSuccess<HealthStatus> = {
    data: {
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  };
  res.json(body);
});

/**
 * GET /api/v1/health/ready — "readiness": can we actually serve traffic (is the DB reachable)?
 * Used by us, uptime monitors and the web app's status check.
 */
healthRouter.get('/ready', async (req, res) => {
  let database: HealthStatus['database'] = 'ok';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    req.log.error({ err }, 'Database health check failed');
    database = 'unreachable';
  }

  const body: ApiSuccess<HealthStatus> = {
    data: {
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  };
  res.status(database === 'ok' ? 200 : 503).json(body);
});
