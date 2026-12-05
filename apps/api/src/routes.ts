import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes';

/**
 * Every feature module plugs in here. Both the storefront and the admin panel
 * call these same routes. Admin routes get their own prefix + role check (Phase 2+).
 */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Phase 2: apiRouter.use('/auth', authRouter); apiRouter.use('/me', meRouter);
// Phase 3: apiRouter.use('/categories', ...); apiRouter.use('/products', ...);
//          apiRouter.use('/admin', requireAuth, requireRole('ADMIN'), adminRouter);
