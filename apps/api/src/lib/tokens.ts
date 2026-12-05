import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Role } from '@shop/shared';
import { env } from '../config/env';

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const jwtKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const ISSUER = 'shop-api';
const AUDIENCE = 'shop-web';

export interface AccessClaims {
  userId: string;
  sessionId: string; // the refresh-token family: one per logged-in device
}

export function signAccessToken(claims: AccessClaims & { role: Role }) {
  return new SignJWT({ sid: claims.sessionId, role: claims.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(jwtKey);
}

/** Returns null for anything invalid: bad signature, expired, wrong issuer… */
export async function readAccessToken(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, jwtKey, {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (!payload.sub || typeof payload.sid !== 'string') return null;
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}

/** A long random string: used for refresh tokens and emailed links. */
export const randomToken = () => randomBytes(48).toString('base64url');

/** The database stores only this fingerprint, so a leaked database contains no usable tokens. */
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

// CSRF token = random value + our signature, so nobody else can invent a valid one.
const csrfSignature = (value: string) =>
  createHmac('sha256', env.JWT_ACCESS_SECRET).update(`csrf:${value}`).digest('base64url');

export function createCsrfToken() {
  const value = randomBytes(24).toString('base64url');
  return `${value}.${csrfSignature(value)}`;
}

export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isValidCsrfToken(token: string) {
  const [value, signature] = token.split('.');
  if (!value || !signature) return false;
  return safeEqual(signature, csrfSignature(value));
}
