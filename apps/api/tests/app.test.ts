import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

// Replace the real database client with a fake, so these tests don't need Postgres.
const queryRaw = vi.fn();
vi.mock('../src/lib/prisma', () => ({ prisma: { $queryRaw: queryRaw } }));

const { createApp } = await import('../src/app');
const { validate } = await import('../src/middleware/validate');
const { errorHandler } = await import('../src/middleware/errorHandler');
const { requestLogger } = await import('../src/middleware/requestLogger');
const { AppError } = await import('../src/utils/AppError');

const app = createApp();

// Braces matter: a function RETURNED from beforeEach is run by Vitest as cleanup after the test.
beforeEach(() => {
  queryRaw.mockReset();
});

describe('health', () => {
  it('GET /api/v1/health → 200 without touching the database', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('GET /api/v1/health/ready → 200 when the database answers', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'ok', database: 'ok' });
  });

  it('GET /api/v1/health/ready → 503 when the database is down', async () => {
    queryRaw.mockRejectedValue(new Error('connection refused'));
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.data).toMatchObject({ status: 'degraded', database: 'unreachable' });
  });
});

describe('errors', () => {
  it('unknown route → 404 in the standard error shape with a request id', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('malformed JSON → 400 INVALID_JSON (not a 500)', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('oversized body → 413', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ big: 'x'.repeat(200 * 1024) }));
    expect(res.status).toBe(413);
  });
});

describe('security headers & CORS', () => {
  it('sets helmet headers and hides Express', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows an allowlisted origin with credentials', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('does not allow an unknown origin', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sends rate-limit headers', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['ratelimit-policy'] ?? res.headers['ratelimit']).toBeDefined();
  });
});

describe('validate() middleware', () => {
  // A tiny throwaway app to test the middleware in isolation.
  const testApp = express();
  testApp.use(requestLogger);
  testApp.use(express.json());
  testApp.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.uuid() }),
      body: z.object({ quantity: z.number().int().min(1).max(10) }),
    }),
    (req, res) => res.json({ data: { params: res.locals.params, body: req.body } }),
  );
  testApp.get('/boom', () => {
    throw AppError.conflict('Already exists');
  });
  testApp.use(errorHandler);

  const id = '0193a1f2-7c4e-7d2a-9b1c-3e5f6a7b8c9d';

  it('passes valid input through', async () => {
    const res = await request(testApp).post(`/items/${id}`).send({ quantity: 2 });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ params: { id }, body: { quantity: 2 } });
  });

  it('rejects invalid input with 400 and field details', async () => {
    const res = await request(testApp).post('/items/not-a-uuid').send({ quantity: 99 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('strips unknown fields (e.g. a sneaky "price")', async () => {
    const res = await request(testApp).post(`/items/${id}`).send({ quantity: 1, price: 1 });
    expect(res.body.data.body).toEqual({ quantity: 1 });
  });

  it('maps AppError to its status code', async () => {
    const res = await request(testApp).get('/boom');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT', message: 'Already exists' });
  });
});
