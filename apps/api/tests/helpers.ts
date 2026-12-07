import request from 'supertest';
import { createApp } from '../src/app';
import { testOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';

export async function resetDatabase() {
  await prisma.$executeRaw`TRUNCATE TABLE "users", "categories", "collections", "coupons", "audit_logs", "webhook_events" CASCADE`;
  testOutbox.length = 0;
}

/** A pretend browser: keeps cookies and sends the CSRF header like our frontend does. */
export async function createBrowser(app = createApp()) {
  const agent = request.agent(app);
  const res = await agent.get('/api/v1/auth/csrf');
  const csrf: string = res.body.data.csrfToken;
  const write = (method: 'post' | 'patch' | 'delete', path: string) =>
    agent[method](`/api/v1${path}`).set('X-CSRF-Token', csrf);
  return {
    app,
    csrf,
    get: (path: string) => agent.get(`/api/v1${path}`),
    post: (path: string, body: object = {}) => write('post', path).send(body),
    patch: (path: string, body: object = {}) => write('patch', path).send(body),
    del: (path: string) => write('delete', path),
  };
}

export function lastEmailToken(to: string) {
  const mail = [...testOutbox].reverse().find((m) => m.to === to);
  const token = mail?.text.match(/token=([\w-]+)/)?.[1];
  if (!token) throw new Error(`No emailed token for ${to}`);
  return token;
}

export const PASSWORD = 'Sup3rSecret!';

export async function signupAndVerify(email: string) {
  const browser = await createBrowser();
  await browser.post('/auth/signup', { name: 'Test User', email, password: PASSWORD }).expect(202);
  await browser
    .post('/auth/verify-email', { token: lastEmailToken(email), password: PASSWORD })
    .expect(200);
  return browser;
}

export async function loggedIn(email: string) {
  const browser = await signupAndVerify(email);
  await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
  return browser;
}

export function cookieValue(res: request.Response, name: string) {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header
    ?.find((c) => c.startsWith(`${name}=`))
    ?.split(';')[0]
    ?.slice(name.length + 1);
}
