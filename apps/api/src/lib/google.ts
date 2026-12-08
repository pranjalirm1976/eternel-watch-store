import { createHash } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { emailSchema } from '@shop/shared';
import { env } from '../config/env';

/**
 * Sign in with Google, done entirely between servers ("authorization code" flow with PKCE):
 * the browser only follows two redirects, so no Google script runs on our pages.
 */
const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** On the website's address, which passes it on to us. Must be listed in the Google console. */
export const googleCallbackUrl = `${env.APP_URL}/api/v1/auth/google/callback`;

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  /** Google runs this mailbox, so whoever holds the Google account holds the address today. */
  ownsMailbox: boolean;
}

export function googleAuthorizeUrl(secrets: { state: string; nonce: string; verifier: string }) {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: googleCallbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state: secrets.state,
    nonce: secrets.nonce,
    code_challenge: createHash('sha256').update(secrets.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.href;
}

const claimsSchema = z.object({
  sub: z.string().min(1).max(255),
  email: emailSchema,
  email_verified: z.literal(true),
  nonce: z.string(),
  name: z.string().optional(),
  hd: z.string().optional(), // set for company accounts (Google Workspace)
});

/** Swaps the one-time code for the person's details. Throws if anything does not add up. */
export async function fetchGoogleProfile(
  code: string,
  secrets: { nonce: string; verifier: string },
): Promise<GoogleProfile> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID ?? '',
      client_secret: env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri: googleCallbackUrl,
      grant_type: 'authorization_code',
      code_verifier: secrets.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // Only Google's short error name, e.g. "invalid_client": never the request itself.
    const body = z.object({ error: z.string() }).safeParse(await res.json().catch(() => null));
    throw new Error(`Google token exchange: ${res.status} ${body.data?.error ?? ''}`);
  }
  const { id_token: idToken } = z.object({ id_token: z.string() }).parse(await res.json());

  const { payload } = await jwtVerify(idToken, googleKeys, {
    algorithms: ['RS256'],
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: env.GOOGLE_CLIENT_ID,
    requiredClaims: ['exp'],
  });
  const claims = claimsSchema.parse(payload);
  if (claims.nonce !== secrets.nonce) throw new Error('Google sign-in: wrong nonce');

  const name = claims.name?.trim().slice(0, 80) ?? '';
  return {
    googleId: claims.sub,
    email: claims.email,
    name: name.length >= 2 ? name : 'Customer',
    ownsMailbox: claims.email.endsWith('@gmail.com') || Boolean(claims.hd),
  };
}
