import { Router, type Response } from 'express';
import { z } from 'zod';
import { idSchema } from '@shop/shared';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import * as wishlist from './wishlist.service';

const params = z.object({ productId: idSchema });
const productIdOf = (res: Response) => (res.locals.params as z.infer<typeof params>).productId;

/** Mounted under /me/wishlist, so it only ever touches the logged-in user's list. */
export function createWishlistRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ data: await wishlist.listWishlist(getAuth(req).user.id) });
  });

  router.get('/ids', async (req, res) => {
    res.json({ data: await wishlist.wishlistIds(getAuth(req).user.id) });
  });

  router.post('/:productId', validate({ params }), async (req, res) => {
    await wishlist.addToWishlist(getAuth(req).user.id, productIdOf(res));
    res.json({ data: { message: 'Saved to your wishlist' } });
  });

  router.delete('/:productId', validate({ params }), async (req, res) => {
    await wishlist.removeFromWishlist(getAuth(req).user.id, productIdOf(res));
    res.json({ data: { message: 'Removed from your wishlist' } });
  });

  return router;
}
