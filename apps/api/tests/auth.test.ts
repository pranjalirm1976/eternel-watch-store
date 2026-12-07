import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { testOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';
import {
  PASSWORD,
  cookieValue,
  createBrowser,
  lastEmailToken,
  loggedIn,
  resetDatabase,
  signupAndVerify,
} from './helpers';

const email = 'asha@example.com';

beforeEach(async () => {
  await resetDatabase();
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe('signup and verification', () => {
  it('stores only hashes, and blocks login until verified', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Asha', email, password: PASSWORD }).expect(202);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.passwordHash).not.toContain(PASSWORD);
    const token = lastEmailToken(email);
    expect(await prisma.authToken.count({ where: { tokenHash: token } })).toBe(0);

    const early = await browser.post('/auth/login', { email, password: PASSWORD });
    expect(early.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    await browser.post('/auth/verify-email', { token, password: PASSWORD }).expect(200);
    await browser.post('/auth/verify-email', { token, password: PASSWORD }).expect(400); // single use
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
  });

  it('rejects an expired link', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Asha', email, password: PASSWORD });
    await prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await browser
      .post('/auth/verify-email', { token: lastEmailToken(email), password: PASSWORD })
      .expect(400);
  });

  it('resends a working verification link, only to unverified accounts', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Asha', email, password: PASSWORD });
    testOutbox.length = 0;

    await browser.post('/auth/resend-verification', { email }).expect(200);
    await browser
      .post('/auth/verify-email', { token: lastEmailToken(email), password: PASSWORD })
      .expect(200);

    testOutbox.length = 0;
    await browser.post('/auth/resend-verification', { email }).expect(200);
    expect(testOutbox).toHaveLength(0);
  });

  it('answers the same for an existing account and leaves it untouched', async () => {
    const browser = await signupAndVerify(email);
    const before = await prisma.user.findUniqueOrThrow({ where: { email } });
    await browser
      .post('/auth/signup', { name: 'Intruder', email, password: 'Other1234x' })
      .expect(202);
    const after = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(testOutbox.at(-1)?.subject).toBe('You already have an account');
  });

  it('never activates a password planted by someone else', async () => {
    const thief = 'Planted1234';
    const browser = await createBrowser();
    const signup = (password: string) =>
      browser.post('/auth/signup', { name: 'Asha', email, password }).expect(202);
    const login = (password: string) => browser.post('/auth/login', { email, password });

    // Before and after the real owner signs up: the owner opens the newest link either way.
    await signup(thief);
    await signup(PASSWORD);
    await signup(thief);
    const token = lastEmailToken(email);
    await browser.post('/auth/verify-email', { token }).expect(400); // a password is required
    await browser.post('/auth/verify-email', { token, password: PASSWORD }).expect(200);
    await login(thief).expect(401);
    await login(PASSWORD).expect(200);
  });

  it('does not let an old link change an active account', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Asha', email, password: PASSWORD });
    const token = lastEmailToken(email);
    await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
    await browser.post('/auth/verify-email', { token, password: 'Different123' });
    await browser.post('/auth/login', { email, password: 'Different123' }).expect(401);
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
  });

  it('ignores a sneaky role field and rejects weak passwords', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Eve', email, password: PASSWORD, role: 'ADMIN' });
    expect((await prisma.user.findUniqueOrThrow({ where: { email } })).role).toBe('CUSTOMER');
    await browser
      .post('/auth/signup', { name: 'Eve', email: 'b@example.com', password: 'short' })
      .expect(400);
  });
});

describe('login and cookies', () => {
  it('sets httpOnly cookies, with the refresh cookie limited to the auth path', async () => {
    const browser = await signupAndVerify(email);
    const res = await browser.post('/auth/login', {
      email: 'ASHA@example.com',
      password: PASSWORD,
    });
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.find((c) => c.startsWith('access_token='))).toMatch(/HttpOnly.*SameSite=Lax/);
    expect(cookies.find((c) => c.startsWith('refresh_token='))).toMatch(/Path=\/api\/v1\/auth/);
    expect(res.body.data).not.toHaveProperty('passwordHash');
    const me = await browser.get('/auth/me').expect(200);
    expect(me.body.data.email).toBe(email);
  });

  it('gives one generic error for a wrong password or unknown email', async () => {
    const browser = await signupAndVerify(email);
    const wrong = await browser.post('/auth/login', { email, password: 'nope12345' });
    const unknown = await browser.post('/auth/login', {
      email: 'x@example.com',
      password: 'nope12345',
    });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('rate limits repeated attempts', async () => {
    const browser = await signupAndVerify(email);
    for (let i = 0; i < 5; i++) await browser.post('/auth/login', { email, password: 'bad12345' });
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(429);
  });

  it('refuses blocked users, including their open sessions', async () => {
    const browser = await loggedIn(email);
    await prisma.user.update({ where: { email }, data: { isBlocked: true } });
    await browser.get('/auth/me').expect(401);
    await browser.post('/auth/refresh').expect(401);
  });
});

describe('admin two-step login', () => {
  async function adminBrowser() {
    const browser = await signupAndVerify(email);
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
    const login = async (code?: string) => {
      // A fresh app each time, so the per-address limit doesn't hide the limits on the code.
      const b = await createBrowser();
      return b.post('/auth/login', { email, password: PASSWORD, ...(code ? { code } : {}) });
    };
    return { browser, login };
  }
  const emailedCode = () => testOutbox.at(-1)!.text.match(/code is (\d{6})/)![1]!;
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('needs the emailed code, which works once', async () => {
    const { login } = await adminBrowser();
    const first = await login();
    expect([first.status, first.body.error.code]).toEqual([401, 'LOGIN_CODE_REQUIRED']);
    expect(cookieValue(first, 'access_token')).toBeUndefined();
    const code = emailedCode();
    expect((await login(wrong(code))).body.error.code).toBe('INVALID_LOGIN_CODE');
    expect((await login(code)).status).toBe(200);
    expect((await login(code)).status).toBe(401);
  });

  it('sends no code for a wrong password', async () => {
    const { browser } = await adminBrowser();
    testOutbox.length = 0;
    await browser.post('/auth/login', { email, password: 'nope12345' }).expect(401);
    expect(testOutbox).toHaveLength(0);
  });

  it('refuses the right code after 5 wrong guesses, when expired, or when replaced', async () => {
    const { login } = await adminBrowser();
    await login();
    const guessed = emailedCode();
    for (let i = 0; i < 5; i++) await login(wrong(guessed));
    expect((await login(guessed)).status).toBe(401);

    await login();
    const expired = emailedCode();
    await prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await login(expired)).status).toBe(401);

    await login();
    const replaced = emailedCode();
    await login();
    if (emailedCode() !== replaced) expect((await login(replaced)).status).toBe(401);
    expect((await login(emailedCode())).status).toBe(200);
  });

  it('limits how many codes are sent, whatever address asks', async () => {
    const { login } = await adminBrowser();
    for (let i = 0; i < 5; i++) expect((await login()).status).toBe(401);
    expect((await login()).status).toBe(429);
  });
});

describe('CSRF', () => {
  const body = { email, password: PASSWORD };

  it('rejects a write without the token', async () => {
    const res = await request(createApp()).post('/api/v1/auth/login').send(body);
    expect(res.body.error.code).toBe('CSRF_FAILED');
  });

  it('rejects a self-made token even if cookie and header match', async () => {
    await request(createApp())
      .post('/api/v1/auth/login')
      .set('Cookie', 'csrf_token=made.up')
      .set('X-CSRF-Token', 'made.up')
      .send(body)
      .expect(403);
  });

  it('rejects a foreign Origin even with a valid token', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/login', body).set('Origin', 'https://evil.example').expect(403);
  });
});

describe('who is here', () => {
  it('answers null for a visitor, the user when logged in, and 401 for a dead session', async () => {
    const visitor = await createBrowser();
    expect((await visitor.get('/auth/session').expect(200)).body).toEqual({ data: null });

    const browser = await loggedIn(email);
    const { data } = (await browser.get('/auth/session').expect(200)).body;
    expect(data).toEqual((await browser.get('/auth/me').expect(200)).body.data);
    expect(data).toMatchObject({ email });
    expect(data).not.toHaveProperty('passwordHash');

    // Only a refresh cookie left: the web app must be told to refresh, not that nobody is here.
    await request(browser.app)
      .get('/api/v1/auth/session')
      .set('Cookie', ['refresh_token=expired-or-made-up'])
      .expect(401);
  });
});

describe('refresh rotation', () => {
  async function loginAndGetRefresh() {
    const browser = await signupAndVerify(email);
    const res = await browser.post('/auth/login', { email, password: PASSWORD });
    return { browser, first: cookieValue(res, 'refresh_token')! };
  }
  /** Replays a specific refresh token, as a thief would. */
  const replay = (browser: Awaited<ReturnType<typeof createBrowser>>, token: string) =>
    request(browser.app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`csrf_token=${browser.csrf}`, `refresh_token=${token}`])
      .set('X-CSRF-Token', browser.csrf);

  it('issues a new token each time', async () => {
    const { browser, first } = await loginAndGetRefresh();
    const res = await browser.post('/auth/refresh').expect(200);
    expect(cookieValue(res, 'refresh_token')).not.toBe(first);
    await browser.get('/auth/me').expect(200);
  });

  it('treats an immediate repeat as a harmless race', async () => {
    const { browser, first } = await loginAndGetRefresh();
    await browser.post('/auth/refresh').expect(200);
    const res = await replay(browser, first);
    expect(res.body.error.code).toBe('REFRESH_RACE');
    await browser.get('/auth/me').expect(200);
  });

  it('ends the whole session when an old token is reused later', async () => {
    const { browser, first } = await loginAndGetRefresh();
    await browser.post('/auth/refresh').expect(200);
    await prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });
    await replay(browser, first).expect(401);
    await browser.get('/auth/me').expect(401);
    await browser.post('/auth/refresh').expect(401);
  });

  it('logout ends the session immediately', async () => {
    const browser = await signupAndVerify(email);
    const res = await browser.post('/auth/login', { email, password: PASSWORD });
    const access = cookieValue(res, 'access_token')!;
    await browser.post('/auth/logout').expect(200);
    // Even a saved copy of the access token stops working.
    await request(browser.app)
      .get('/api/v1/auth/me')
      .set('Cookie', `access_token=${access}`)
      .expect(401);
  });
});

describe('password reset and change', () => {
  it('works once and logs out every device', async () => {
    const browser = await loggedIn(email);
    await browser.post('/auth/forgot-password', { email }).expect(200);
    const token = lastEmailToken(email);
    await browser.post('/auth/reset-password', { token, password: 'Brandnew123' }).expect(200);
    await browser.post('/auth/reset-password', { token, password: 'Another1234' }).expect(400);
    await browser.get('/auth/me').expect(401);
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(401);
    await browser.post('/auth/login', { email, password: 'Brandnew123' }).expect(200);
  });

  it('does not reveal whether an email exists', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/forgot-password', { email: 'ghost@example.com' }).expect(200);
    expect(testOutbox).toHaveLength(0);
  });

  it('changing the password keeps this device and drops the others', async () => {
    const here = await loggedIn(email);
    const other = await createBrowser();
    await other.post('/auth/login', { email, password: PASSWORD }).expect(200);
    await here
      .patch('/me/password', { currentPassword: PASSWORD, newPassword: 'Brandnew123' })
      .expect(200);
    await here.get('/auth/me').expect(200);
    await other.get('/auth/me').expect(401);
  });
});
