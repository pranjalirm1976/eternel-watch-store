import { Router } from 'express';
import { z } from 'zod';
import { addressSchema, idSchema } from '@shop/shared';
import { getAuth } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import * as addresses from './address.service';

const params = z.object({ id: idSchema });
type Params = z.infer<typeof params>;

export function createAddressRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ data: await addresses.listAddresses(getAuth(req).user.id) });
  });

  router.post('/', validate({ body: addressSchema }), async (req, res) => {
    res.status(201).json({ data: await addresses.createAddress(getAuth(req).user.id, req.body) });
  });

  router.patch('/:id', validate({ params, body: addressSchema }), async (req, res) => {
    const { id } = res.locals.params as Params;
    res.json({ data: await addresses.updateAddress(getAuth(req).user.id, id, req.body) });
  });

  router.post('/:id/default', validate({ params }), async (req, res) => {
    const { id } = res.locals.params as Params;
    res.json({ data: await addresses.setDefaultAddress(getAuth(req).user.id, id) });
  });

  router.delete('/:id', validate({ params }), async (req, res) => {
    const { id } = res.locals.params as Params;
    await addresses.deleteAddress(getAuth(req).user.id, id);
    res.json({ data: { message: 'Address deleted' } });
  });

  return router;
}
