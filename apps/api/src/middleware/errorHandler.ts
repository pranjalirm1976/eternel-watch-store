import type { ErrorRequestHandler } from 'express';
import { ZodError, z } from 'zod';
import type { ApiErrorBody } from '@shop/shared';
import { Prisma } from '../generated/prisma/client';
import { isProduction } from '../config/env';
import { AppError } from '../utils/AppError';

/**
 * THE central error handler. Every error thrown anywhere ends up here
 * (Express 5 also catches errors from async handlers automatically).
 *
 * Its job: turn any error into the standard { error: { code, message } } shape,
 * pick the right HTTP status, and NEVER leak internals (stack traces, SQL) to the client.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const { statusCode, body } = toResponse(err);
  body.error.requestId = String(req.id ?? '');

  if (statusCode >= 500) {
    req.log.error({ err }, 'Unhandled error');
  }

  res.status(statusCode).json(body);
};

function toResponse(err: unknown): { statusCode: number; body: ApiErrorBody } {
  const make = (statusCode: number, code: string, message: string, details?: unknown) => ({
    statusCode,
    body: { error: { code, message, ...(details === undefined ? {} : { details }) } },
  });

  // 1. Errors we threw on purpose.
  if (err instanceof AppError) {
    return make(err.statusCode, err.code, err.message, err.details);
  }

  // 2. zod validation failures → 400 with per-field messages.
  if (err instanceof ZodError) {
    return make(400, 'VALIDATION_ERROR', 'Some fields are invalid', z.flattenError(err));
  }

  // 3. Known database errors.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return make(409, 'ALREADY_EXISTS', 'That record already exists');
    if (err.code === 'P2025') return make(404, 'NOT_FOUND', 'Record not found');
    if (err.code === 'P2003') return make(409, 'IN_USE', 'Record is referenced by other data');
  }

  // 4. Malformed JSON body / body too large (thrown by express.json()).
  if (isHttpError(err)) {
    if (err.type === 'entity.parse.failed') return make(400, 'INVALID_JSON', 'Malformed JSON body');
    if (err.type === 'entity.too.large')
      return make(413, 'PAYLOAD_TOO_LARGE', 'Request is too large');
    if (err.status >= 400 && err.status < 500)
      return make(err.status, 'BAD_REQUEST', 'Bad request');
  }

  // 5. Anything else is a bug → generic 500. Details go to the log, not the client.
  return make(
    500,
    'INTERNAL_ERROR',
    isProduction ? 'Something went wrong' : String((err as Error)?.message ?? err),
  );
}

function isHttpError(err: unknown): err is { status: number; type?: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { status?: unknown }).status === 'number'
  );
}
