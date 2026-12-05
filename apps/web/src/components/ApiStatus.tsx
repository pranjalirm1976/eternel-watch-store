import type { HealthStatus } from '@shop/shared';
import { ApiError, api } from '@/lib/api-client';

/**
 * Server Component that asks the API "are you and the database OK?".
 * Proves the full chain works: browser → Next.js → Express API → PostgreSQL.
 *
 * It fetches fresh data on every request, so the page must wrap it in <Suspense>
 * (a Cache Components rule: uncached data streams in after the static shell).
 */
export async function ApiStatus() {
  let status: HealthStatus | null = null;
  let error: string | null = null;

  try {
    const res = await api<HealthStatus>('/health/ready', { cache: 'no-store' });
    status = res.data;
  } catch (err) {
    error = err instanceof ApiError ? `${err.code}: ${err.message}` : 'Unknown error';
  }

  const ok = status?.status === 'ok';

  return (
    <div className="rounded-lg border border-black/10 p-4 text-sm dark:border-white/15">
      <p className="flex items-center gap-2 font-medium">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`}
        />
        API: {status ? status.status : 'unreachable'}
      </p>
      {status && <p className="mt-1 opacity-70">Database: {status.database}</p>}
      {error && <p className="mt-1 text-red-600">{error}</p>}
    </div>
  );
}

export function ApiStatusSkeleton() {
  return (
    <div className="rounded-lg border border-black/10 p-4 text-sm opacity-60 dark:border-white/15">
      Checking API…
    </div>
  );
}
