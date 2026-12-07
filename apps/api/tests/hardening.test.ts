import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { envSchema } from '../src/config/env';
import { housekeeping } from '../src/jobs/housekeeping';
import { prisma } from '../src/lib/prisma';
import { resetDatabase, signupAndVerify } from './helpers';

beforeEach(resetDatabase);
afterAll(async () => {
  await prisma.$disconnect();
});

describe('rate limits', () => {
  const app = createApp();
  it('count visitors, but not the web server or webhooks', async () => {
    const visitor = await request(app).get('/api/v1/health');
    expect(visitor.headers.ratelimit).toBeDefined();
    const server = await request(app)
      .get('/api/v1/health')
      .set('X-Internal-Key', 'test-internal-key-test-internal-key-1234');
    expect(server.headers.ratelimit).toBeUndefined();
    const forged = await request(app).get('/api/v1/health').set('X-Internal-Key', 'guess');
    expect(forged.headers.ratelimit).toBeDefined();
    const webhook = await request(app).post('/api/v1/webhooks/courier').send({});
    expect(webhook.headers.ratelimit).toBeUndefined();
  });
});

describe('production settings', () => {
  const good = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://u:p@db:5432/shop',
    CORS_ORIGINS: 'https://www.example.com',
    APP_URL: 'https://www.example.com',
    JWT_ACCESS_SECRET: 'x'.repeat(40),
    RESEND_API_KEY: 're_123',
    INTERNAL_API_KEY: 'k'.repeat(40),
    STORE_LEGAL_NAME: 'Example Watches Pvt Ltd',
    STORE_ADDRESS: '1 Main Road, Pune 411001',
    STORE_EMAIL: 'hello@example.com',
  };
  const problems = (env: Record<string, string>) => {
    const res = envSchema.safeParse(env);
    return res.success ? [] : res.error.issues.map((i) => String(i.path[0]));
  };

  it('accept a complete setup', () => {
    expect(problems(good)).toEqual([]);
  });

  it('refuse missing business details, keys, webhooks and plain http', () => {
    const { STORE_LEGAL_NAME: _, INTERNAL_API_KEY: __, ...rest } = good;
    expect(problems(rest)).toEqual(
      expect.arrayContaining(['STORE_LEGAL_NAME', 'INTERNAL_API_KEY']),
    );
    expect(problems({ ...good, RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's' })).toEqual([
      'RAZORPAY_WEBHOOK_SECRET',
    ]);
    expect(problems({ ...good, APP_URL: 'http://www.example.com' })).toEqual(['APP_URL']);
    expect(problems({ ...good, CORS_ORIGINS: 'http://www.example.com' })).toEqual(['CORS_ORIGINS']);
    expect(problems({ ...good, STORE_GSTIN: '12345' })).toEqual(['STORE_GSTIN']);
    expect(problems({ ...good, STORE_GSTIN: '27AAPFU0939F1ZV' })).toEqual([]);
  });

  it('do not ask for any of it in development', () => {
    expect(
      problems({
        ...good,
        NODE_ENV: 'development',
        STORE_LEGAL_NAME: '',
        APP_URL: 'http://localhost:3000',
      }),
    ).toEqual([]);
  });
});

describe('housekeeping', () => {
  it('removes long-expired sessions, email links and old webhook records only', async () => {
    await signupAndVerify('asha@example.com');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    const day = 86_400_000;
    const at = (days: number) => new Date(Date.now() - days * day);
    await prisma.refreshToken.createMany({
      data: [
        { userId: user.id, tokenHash: 'old', familyId: crypto.randomUUID(), expiresAt: at(10) },
        { userId: user.id, tokenHash: 'recent', familyId: crypto.randomUUID(), expiresAt: at(2) },
      ],
    });
    await prisma.webhookEvent.createMany({
      data: [
        { provider: 'RAZORPAY', eventId: 'old', type: 'x', payload: {}, createdAt: at(200) },
        { provider: 'RAZORPAY', eventId: 'new', type: 'x', payload: {}, createdAt: at(10) },
      ],
    });
    await prisma.authToken.updateMany({ data: { expiresAt: at(30) } });

    const removed = await housekeeping();
    expect(removed.sessions).toBe(1);
    expect(removed.webhooks).toBe(1);
    expect(removed.links).toBeGreaterThan(0);
    expect(await prisma.refreshToken.count({ where: { tokenHash: 'recent' } })).toBe(1);
    expect(await prisma.webhookEvent.findMany({ select: { eventId: true } })).toEqual([
      { eventId: 'new' },
    ]);
  });
});

describe('store info', () => {
  it('includes the business details and the return window', async () => {
    const res = await request(createApp()).get('/api/v1/store-info').expect(200);
    expect(res.body.data).toMatchObject({
      returnWindowDays: 7,
      business: { legalName: 'Watch Test Pvt Ltd', email: 'hello@example.com', gstin: null },
    });
  });
});
