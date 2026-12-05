import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  adminReviewQuerySchema,
  idSchema,
  reviewModerationSchema,
  reviewSchema,
  type AdminReviewQuery,
} from '@shop/shared';
import { actorOf } from '../../lib/audit';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import * as reviews from './review.service';

const byProduct = z.object({ productId: idSchema });
const byId = z.object({ id: idSchema });
const productIdOf = (res: Response) => (res.locals.params as z.infer<typeof byProduct>).productId;
const idOf = (res: Response) => (res.locals.params as z.infer<typeof byId>).id;

/** The logged-in customer's own reviews. Mounted under /me/reviews. */
export function createMyReviewRouter() {
  const router = Router();
  const writeLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(AppError.tooManyRequests()),
  });

  router.get('/:productId', validate({ params: byProduct }), async (req, res) => {
    res.json({ data: await reviews.getMyReview(getAuth(req).user.id, productIdOf(res)) });
  });

  router.patch(
    '/:productId',
    writeLimit,
    validate({ params: byProduct, body: reviewSchema }),
    async (req, res) => {
      const data = await reviews.saveMyReview(getAuth(req).user.id, productIdOf(res), req.body);
      res.json({ data });
    },
  );

  router.delete('/:productId', validate({ params: byProduct }), async (req, res) => {
    await reviews.deleteMyReview(getAuth(req).user.id, productIdOf(res));
    res.json({ data: { message: 'Review deleted' } });
  });

  return router;
}

/** Moderation. Mounted inside the admin router, so the admin role is already required. */
export function createAdminReviewRouter() {
  const router = Router();

  router.get('/', validate({ query: adminReviewQuerySchema }), async (_req, res) => {
    res.json(await reviews.listAdminReviews(res.locals.query as AdminReviewQuery));
  });

  router.patch(
    '/:id',
    validate({ params: byId, body: reviewModerationSchema }),
    async (req, res) => {
      await reviews.moderateReview(actorOf(req), idOf(res), req.body.status);
      res.json({ data: { message: 'Saved' } });
    },
  );

  router.delete('/:id', validate({ params: byId }), async (req, res) => {
    await reviews.deleteReview(actorOf(req), idOf(res));
    res.json({ data: { message: 'Review deleted' } });
  });

  return router;
}
