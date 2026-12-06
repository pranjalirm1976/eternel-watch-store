'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { ActivityRow } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { when } from '@/components/orders/OrderParts';
import { Pager } from '@/components/orders/Pager';
import { Alert, Select } from '@/components/ui/form';

const AREAS = [
  ['order', 'Orders'],
  ['return', 'Returns'],
  ['product', 'Products'],
  ['category', 'Categories'],
  ['collection', 'Collections'],
  ['coupon', 'Coupons'],
  ['review', 'Reviews'],
  ['customer', 'Customers'],
] as const;

/** Where the changed record can be seen. Return actions are recorded against their order. */
function linkFor(entity: string, id: string) {
  if (entity === 'order' || entity === 'return') return `/admin/orders/${id}`;
  if (entity === 'customer') return `/admin/customers/${id}`;
  if (entity === 'product') return `/admin/products/${id}`;
  return null;
}

/** "order.refund.retry" → "order refund retry" */
const words = (action: string) => action.replaceAll('.', ' ').replaceAll('_', ' ');

function Activity() {
  const params = useSearchParams();
  const entityId = params.get('entityId') ?? '';
  const [filter, setFilter] = useState({ entity: params.get('entity') ?? '', page: 1 });
  const query = new URLSearchParams({ page: String(filter.page) });
  if (filter.entity) query.set('entity', filter.entity);
  if (entityId) query.set('entityId', entityId);
  const { data, problem } = useLoad<ActivityRow[]>(`/admin/activity?${query}`);

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Activity log</h1>
      <p className="text-sm opacity-70">
        Every change made in the admin panel: who, what and when.
        {entityId && ' Showing one record only.'}
      </p>
      <Select
        label="Area"
        name="entity"
        value={filter.entity}
        onChange={(e) => setFilter({ entity: e.target.value, page: 1 })}
      >
        <option value="">Everything</option>
        {AREAS.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </Select>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">Nothing recorded yet.</p>}
      {data?.map((a) => (
        <article key={a.id} className={`${card} flex flex-col gap-1`}>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">{words(a.action)}</span>
            <span className="opacity-70">{when(a.at)}</span>
          </div>
          <span className="opacity-70">
            By {a.actorName ? `${a.actorName} (${a.actorEmail})` : 'a deleted account'}
            {linkFor(a.entity, a.entityId) && (
              <>
                {' · '}
                <Link
                  href={linkFor(a.entity, a.entityId)!}
                  className="underline underline-offset-4"
                >
                  Open {a.entity === 'return' ? 'order' : a.entity}
                </Link>
              </>
            )}
          </span>
          {a.changes != null && (
            <details>
              <summary className="cursor-pointer">Details</summary>
              <pre className="mt-1 overflow-x-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(a.changes, null, 2)}
              </pre>
            </details>
          )}
        </article>
      ))}
      {data && (
        <Pager
          page={filter.page}
          count={data.length}
          onPage={(page) => setFilter((f) => ({ ...f, page }))}
        />
      )}
    </main>
  );
}

export default function ActivityPage() {
  // useSearchParams needs a Suspense boundary for the page to build.
  return (
    <Suspense fallback={<main className={AdminPage}>Loading…</main>}>
      <Activity />
    </Suspense>
  );
}
