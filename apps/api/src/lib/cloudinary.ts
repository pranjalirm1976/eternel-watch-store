import { createHash } from 'node:crypto';
import type { UploadSignature } from '@shop/shared';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { logger } from './logger';

const FOLDER = 'shop/products';

function config() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key } = env;
  const secret = env.CLOUDINARY_API_SECRET;
  return cloud && key && secret ? { cloud, key, secret } : null;
}

/** Cloudinary's scheme: SHA-1 of the sorted parameters followed by the API secret. */
function sign(params: Record<string, string>, secret: string) {
  const text = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return createHash('sha1')
    .update(text + secret)
    .digest('hex');
}

/** Lets the admin's browser upload straight to Cloudinary without ever seeing the secret. */
export function uploadSignature(): UploadSignature {
  const c = config();
  if (!c) {
    throw new AppError(
      503,
      'UPLOADS_NOT_CONFIGURED',
      'File uploads are not set up yet. Paste an image link instead.',
    );
  }
  const params = {
    allowed_formats: 'jpg,jpeg,png,webp,avif',
    folder: FOLDER,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloud}/image/upload`,
    fields: { ...params, api_key: c.key, signature: sign(params, c.secret) },
  };
}

/**
 * The same for 3D models (.glb), uploaded as Cloudinary "raw" files into their own folder.
 * The admin page checks the 15 MB limit before uploading.
 */
export function modelUploadSignature(): UploadSignature {
  const c = config();
  if (!c) {
    throw new AppError(
      503,
      'UPLOADS_NOT_CONFIGURED',
      'File uploads are not set up yet. Paste a link to the .glb file instead.',
    );
  }
  const params = { folder: 'shop/models', timestamp: String(Math.floor(Date.now() / 1000)) };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.cloud}/raw/upload`,
    fields: { ...params, api_key: c.key, signature: sign(params, c.secret) },
  };
}

/** An image claiming to be one of our uploads must really live in our account and folder. */
export function assertOwnUpload(url: string, publicId: string) {
  const c = config();
  const ok =
    c &&
    publicId.startsWith(`${FOLDER}/`) &&
    url.startsWith(`https://res.cloudinary.com/${c.cloud}/image/upload/`) &&
    url.includes(`/${publicId}.`);
  if (!ok) throw AppError.badRequest('That uploaded image could not be verified');
}

/** Best effort, in the background: a leftover file is harmless, a failed delete shouldn't block. */
export function destroyUpload(publicId: string) {
  const c = config();
  if (!c || !publicId) return;
  const params = { public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new URLSearchParams({
    ...params,
    api_key: c.key,
    signature: sign(params, c.secret),
  });
  void fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/image/destroy`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(10_000),
  })
    .then((res) => {
      if (!res.ok) throw new Error(`Cloudinary responded ${res.status}`);
    })
    .catch((err: unknown) => logger.warn({ err, publicId }, 'Could not delete uploaded image'));
}
