import { isIP } from 'node:net';
import type { RequestHandler } from 'express';
import { isInternalCall } from './rateLimit';

/**
 * When the website passes browser calls on to us (its /api/v1 route), they all arrive from the
 * web server's address. It then names the visitor in X-Client-IP, so each visitor gets their own
 * rate limits. Only believed together with the shared INTERNAL_API_KEY: otherwise anyone could
 * invent a new address for every request.
 */
export const clientIp: RequestHandler = (req, _res, next) => {
  const ip = req.get('X-Client-IP');
  if (ip && isIP(ip) && isInternalCall(req)) {
    Object.defineProperty(req, 'ip', { value: ip, configurable: true });
  }
  next();
};
