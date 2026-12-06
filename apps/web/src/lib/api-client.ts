import type { ApiErrorBody, ApiSuccess } from '@shop/shared';
import { INTERNAL_API_KEY, PUBLIC_API_URL, SERVER_API_URL } from './config';

/** Thrown for any non-2xx API response. Carries the API's error code so UI can react to it. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type ApiRequestInit = Omit<RequestInit, 'body'> & { body?: unknown };

const isBrowser = () => typeof window !== 'undefined';

async function send<T>(path: string, init: ApiRequestInit): Promise<ApiSuccess<T>> {
  const baseUrl = isBrowser() ? PUBLIC_API_URL : SERVER_API_URL;
  const { body, headers, ...rest } = init;
  const method = (rest.method ?? 'GET').toUpperCase();
  const csrf = isBrowser() && method !== 'GET' ? await csrfToken() : null;

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      credentials: 'include', // send our login cookies
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        ...(!isBrowser() && INTERNAL_API_KEY ? { 'X-Internal-Key': INTERNAL_API_KEY } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.');
  }

  const json: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const err = (json as ApiErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? 'UNKNOWN_ERROR',
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
      err?.requestId,
    );
  }

  return json as ApiSuccess<T>;
}

const readCookie = (name: string) =>
  document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);

async function fetchCsrfToken() {
  const res = await send<{ csrfToken: string }>('/auth/csrf', {});
  return res.data.csrfToken;
}

async function csrfToken() {
  const fromCookie = readCookie('csrf_token');
  return fromCookie ? decodeURIComponent(fromCookie) : fetchCsrfToken();
}

let refreshing: Promise<boolean> | null = null;

/** Many requests can fail at once when the access token expires; they share one refresh. */
function refreshSession() {
  refreshing ??= send('/auth/refresh', { method: 'POST' })
    .then(() => true)
    // REFRESH_RACE means another tab just refreshed, so the cookies are already good.
    .catch((err) => err instanceof ApiError && err.code === 'REFRESH_RACE')
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * The ONE way the web app talks to the API, used by storefront AND admin pages.
 *
 *   const { data } = await api<Address[]>('/me/addresses');
 *
 * In the browser it also: adds the CSRF header, and when the 15-minute access token has
 * expired, silently refreshes it and retries once.
 */
export async function api<T>(path: string, init: ApiRequestInit = {}): Promise<ApiSuccess<T>> {
  try {
    return await send<T>(path, init);
  } catch (err) {
    if (!isBrowser() || !(err instanceof ApiError)) throw err;
    if (err.code === 'CSRF_FAILED') {
      await fetchCsrfToken();
      return send<T>(path, init);
    }
    const canRefresh = err.code === 'UNAUTHORIZED' && path !== '/auth/login';
    if (canRefresh && (await refreshSession())) return send<T>(path, init);
    throw err;
  }
}

/**
 * Downloads a file from the API (with the login cookie) and saves it under `fileName`.
 * Errors come back as the API's message, like any other call.
 */
export async function downloadFile(path: string, fileName: string) {
  let res: Response;
  try {
    res = await fetch(`${PUBLIC_API_URL}${path}`, { credentials: 'include' });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.');
  }
  if (!res.ok) {
    const err = ((await res.json().catch(() => null)) as ApiErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? 'UNKNOWN_ERROR',
      err?.message ?? `Download failed (${res.status})`,
    );
  }
  const url = URL.createObjectURL(await res.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
