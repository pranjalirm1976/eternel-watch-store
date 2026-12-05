import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ApiSuccess, PublicUser } from '@shop/shared';
import { ApiError, api } from './api-client';

/** Calls the API from the Next.js server, passing along the visitor's cookies. */
export async function serverApi<T>(path: string): Promise<ApiSuccess<T>> {
  const cookie = (await cookies()).toString();
  return api<T>(path, { headers: { Cookie: cookie }, cache: 'no-store' });
}

/**
 * For protected pages. If the access token is missing or expired we go to /session,
 * which tries a refresh in the browser (the server never sees the refresh cookie).
 *
 * This is for a smooth experience. The real protection is in the API.
 */
export async function requireUser(returnTo: string): Promise<PublicUser> {
  try {
    return (await serverApi<PublicUser>('/auth/me')).data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect(`/session?next=${encodeURIComponent(returnTo)}`);
    }
    throw err;
  }
}
