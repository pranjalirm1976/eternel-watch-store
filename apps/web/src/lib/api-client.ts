import type { ApiErrorBody, ApiSuccess } from '@shop/shared';
import { PUBLIC_API_URL, SERVER_API_URL } from './config';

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

type ApiRequestInit = Omit<RequestInit, 'body'> & { body?: unknown };

/**
 * The ONE way the web app talks to the API, used by storefront AND admin pages.
 *
 *   const { data } = await api<Product[]>('/products');
 *
 * - Sends cookies (`credentials: 'include'`) so login works from Phase 2.
 * - Turns error responses into a typed ApiError.
 * - Phase 2 adds: X-CSRF-Token header and automatic token refresh on 401.
 */
export async function api<T>(path: string, init: ApiRequestInit = {}): Promise<ApiSuccess<T>> {
  const baseUrl = typeof window === 'undefined' ? SERVER_API_URL : PUBLIC_API_URL;
  const { body, headers, ...rest } = init;

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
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
