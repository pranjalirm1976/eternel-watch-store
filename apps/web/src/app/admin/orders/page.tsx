'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ORDER_STATUSES, type AdminOrderRow } from '@shop/shared';
import { AdminPage, useLoad } from '@/components/admin/use-load';
import { label, OrderRow } from '@/components/orders/OrderParts';
import { Pager } from '@/components/orders/Pager';
import { Alert, Button, Field, Select } from '@/components/ui/form';
import { formValues } from '@/lib/use-submit';

export default function AdminOrdersPage() {
  const [filter, setFilter] = useState({ status: '', q: '', page: 1 });
  const query = new URLSearchParams({ page: String(filter.page) });
  if (filter.status) query.set('status', filter.status);
  if (filter.q) query.set('q', filter.q);
  const { data, problem } = useLoad<AdminOrderRow[]>(`/admin/orders?${query}`);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(formValues(event.currentTarget).q ?? '').trim();
    setFilter((f) => ({ ...f, q, page: 1 }));
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Orders</h1>
      <Select
        label="Status"
        name="status"
        value={filter.status}
        onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value, page: 1 }))}
      >
        <option value="">All</option>
        {ORDER_STATUSES.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </Select>
      <form onSubmit={search} className="flex items-end gap-3">
        <Field label="Order number or customer email" name="q" maxLength={80} />
        <Button variant="secondary">Search</Button>
      </form>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">No orders found.</p>}
      {data?.map((order) => (
        <Link key={order.id} href={`/admin/orders/${order.id}`} className="flex flex-col gap-1">
          <OrderRow order={order} />
          <span className="text-xs opacity-60">
            {order.customerName} ({order.customerEmail})
          </span>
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
