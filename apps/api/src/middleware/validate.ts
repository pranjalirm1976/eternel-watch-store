import type { RequestHandler } from 'express';
import type { z } from 'zod';

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/**
 * Checks the request against zod schemas BEFORE the route handler runs.
 * Invalid input never reaches our business logic; the error handler replies 400 with details.
 *
 *   router.post('/addresses', validate({ body: addressSchema }), controller.create)
 *
 * Validated (and cleaned/coerced) values are put back on the request:
 *   • req.body is replaced directly.
 *   • query/params are read-only getters in Express 5, so they go on res.locals.query / res.locals.params.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, res, next) => {
    if (schemas.params) res.locals.params = schemas.params.parse(req.params);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
    next();
  };
}
