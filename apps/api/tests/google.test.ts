import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { envSchema } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { PASSWORD, cookieValue, createBrowser, resetDatabase, signupAndVerify } from './helpers';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const email = 'asha@gmail.com';
const google = await generateKeyPair('RS256');
const stranger = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(google.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };

type Browser = Awaited<ReturnType<typeof createBrowser>>;
interface Options {
  claims?: Record<string, unknown>;
  audience?: string;
  issuer?: string;
  key?: typeof google.privateKey;
  state?: string;
  next?: string;
}
let tokenRequest: URLSearchParams | undefined;

beforeEach(async () => {
  await resetDatabase();
  tokenRequest = undefined;
});
afterEach(() => {
  vi.unstubAllGlobals();
});
afterAll(async () => {
  await prisma.$disconnect();
});

/** Goes to "Google" and comes back, with Google's two servers played by this test. */
async function signIn(browser: Browser, options: Options = {}) {
  const start = await browser
    .get(`/auth/google${options.next ? `?next=${encodeURIComponent(options.next)}` : ''}`)
    .expect(302);
  const sent = new URL(start.headers.location!).searchParams;
  const idToken = await new SignJWT({
    email,
    email_verified: true,
    name: 'Asha Rao',
    nonce: sent.get('nonce'),
    ...options.claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject(String(options.claims?.sub ?? 'google-1'))
    .setIssuer(options.issuer ?? 'https://accounts.google.com')
    .setAudience(options.audience ?? CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(options.key ?? google.privateKey);
  vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
    if (String(url).includes('/certs')) return Response.json({ keys: [jwk] });
    tokenRequest = init?.body as URLSearchParams;
    return Response.json({ id_token: idToken });
  });
  const state = options.state ?? sent.get('state')!;
  const back = await browser
    .get(`/auth/google/callback?code=one-time-code&state=${encodeURIComponent(state)}`)
    .expect(302);
  return { start, sent, back };
}

const refused = async (
  browser: Browser,
  back: { headers: Record<string, string> },
  why: string,
) => {
  expect(back.headers.location).toBe(`http://localhost:3000/login?google=${why}`);
  expect((await browser.get('/auth/session')).body.data).toBeNull();
};

describe('sign in with Google', () => {
  it('creates a confirmed account, then finds it again by its Google id', async () => {
    const browser = await createBrowser();
    const { start, sent, back } = await signIn(browser, { next: '/checkout' });
    expect(start.headers.location).toMatch(/^https:\/\/accounts\.google\.com\//);
    expect(start.headers.location).not.toContain('test-google-secret');
    expect(sent.get('redirect_uri')).toBe('http://localhost:3000/api/v1/auth/google/callback');
    expect(sent.get('code_challenge_method')).toBe('S256');
    expect(String(start.headers['set-cookie'])).toMatch(/google_login=.*HttpOnly; SameSite=Lax/);
    expect(tokenRequest?.get('code_verifier')).toBeTruthy();
    expect(back.headers.location).toBe('http://localhost:3000/session?next=%2Fcheckout');
    expect(cookieValue(back, 'access_token')).toBeTruthy();
    expect((await browser.get('/auth/me').expect(200)).body.data).toMatchObject({
      email,
      name: 'Asha Rao',
      role: 'CUSTOMER',
    });

    // The person changed their address at Google: still the same account here.
    await signIn(await createBrowser(), { claims: { email: 'new@gmail.com' } });
    const users = await prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ email, googleId: 'google-1' });
    expect(users[0]!.emailVerifiedAt).not.toBeNull();
  });

  it('connects an existing account and keeps its password', async () => {
    const browser = await signupAndVerify(email);
    await signIn(browser);
    await browser.get('/auth/me').expect(200);
    expect(await prisma.user.count()).toBe(1);
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(200);
  });

  it('drops a password planted on an unconfirmed sign-up', async () => {
    const browser = await createBrowser();
    await browser.post('/auth/signup', { name: 'Thief', email, password: PASSWORD }).expect(202);
    await signIn(browser);
    expect((await browser.get('/auth/me').expect(200)).body.data.name).toBe('Asha Rao');
    await browser.post('/auth/login', { email, password: PASSWORD }).expect(401);
  });

  it('does not take over an account whose mailbox Google does not run', async () => {
    const outside = 'asha@example.com';
    await signupAndVerify(outside);
    const browser = await createBrowser();
    const { back } = await signIn(browser, { claims: { email: outside } });
    await refused(browser, back, 'password');
  });

  it('does not let a second Google account into a connected account', async () => {
    await signIn(await createBrowser());
    const browser = await createBrowser();
    const { back } = await signIn(browser, { claims: { sub: 'google-2' } });
    await refused(browser, back, 'password');
  });

  it('refuses admins and blocked customers', async () => {
    await signIn(await createBrowser());
    const browser = await createBrowser();
    await prisma.user.updateMany({ data: { role: 'ADMIN' } });
    await refused(browser, (await signIn(browser)).back, 'admin');
    await prisma.user.updateMany({ data: { role: 'CUSTOMER', isBlocked: true } });
    await refused(browser, (await signIn(browser)).back, 'blocked');
  });

  it.each<[string, Options]>([
    ['another state', { state: 'x'.repeat(64) }],
    ['another nonce', { claims: { nonce: 'other' } }],
    ['a token for another site', { audience: 'other-client' }],
    ['a token from someone else', { issuer: 'https://evil.example' }],
    ['a forged signature', { key: stranger.privateKey }],
    ['an unconfirmed address', { claims: { email_verified: false } }],
  ])('refuses %s', async (_name, options) => {
    const browser = await createBrowser();
    await refused(browser, (await signIn(browser, options)).back, 'failed');
    expect(await prisma.user.count()).toBe(0);
  });

  it('cannot be finished by a browser that did not start it, or twice', async () => {
    const starter = await createBrowser();
    const { sent } = await signIn(starter);
    const url = `/auth/google/callback?code=c&state=${sent.get('state')}`;
    for (const browser of [await createBrowser(), starter]) {
      const back = await browser.get(url).expect(302);
      expect(back.headers.location).toBe('http://localhost:3000/login?google=failed');
    }
  });

  it('says when the visitor cancelled', async () => {
    const browser = await createBrowser();
    const back = await browser.get('/auth/google/callback?error=access_denied');
    await refused(browser, back, 'cancelled');
  });

  it('is announced to the website, and needs both settings', async () => {
    const browser = await createBrowser();
    expect((await browser.get('/store-info')).body.data.googleSignIn).toBe(true);
    const half = envSchema.safeParse({ ...process.env, GOOGLE_CLIENT_SECRET: '' });
    expect(half.success).toBe(false);
    const none = { ...process.env, GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' };
    expect(envSchema.safeParse(none).success).toBe(true);
  });
});
