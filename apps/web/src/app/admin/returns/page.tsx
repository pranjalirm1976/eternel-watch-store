'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatPaise, RETURN_REASONS, RETURN_STATUSES, type AdminReturnRow } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { label, when } from '@/components/orders/OrderParts';
import { Pager } from '@/components/orders/Pager';
import { Alert, Select } from '@/components/ui/form';

export default function AdminReturnsPage() {
  const [filter, setFilter] = useState({ status: 'REQUESTED', page: 1 });
  const query = new URLSearchParams({ page: String(filter.page) });
  if (filter.status) query.set('status', filter.status);
  const { data, problem } = useLoad<AdminReturnRow[]>(`/admin/returns?${query}`);

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Returns and exchanges</h1>
      <Select
        label="Status"
        name="status"
        value={filter.status}
        onChange={(e) => setFilter({ status: e.target.value, page: 1 })}
      >
        <option value="">All</option>
        {RETURN_STATUSES.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </Select>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">Nothing here.</p>}
      {data?.map((r) => (
        <Link
          key={r.id}
          href={`/admin/orders/${r.orderId}`}
          className={`${card} flex justify-between gap-3`}
        >
          <div className="flex flex-col">
            <span className="font-medium">
              {r.orderNumber} · {r.type === 'EXCHANGE' ? 'Size exchange' : 'Refund'}
            </span>
            <span className="opacity-70">
              {r.customerName} · {when(r.createdAt)} · {r.itemCount} item
              {r.itemCount === 1 ? '' : 's'} · {RETURN_REASONS[r.reason] ?? r.reason}
            </span>
          </div>
          <div className="flex flex-col items-end">
            {r.refundAmountPaise !== null && (
              <span className="font-semibold">{formatPaise(r.refundAmountPaise)}</span>
            )}
            <span>{label(r.status)}</span>
          </div>
        </Link>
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
