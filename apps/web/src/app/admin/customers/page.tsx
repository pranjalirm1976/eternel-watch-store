'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { formatPaise, type AdminCustomerRow } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { when } from '@/components/orders/OrderParts';
import { Pager } from '@/components/orders/Pager';
import { Alert, Button, Field, Select } from '@/components/ui/form';
import { formValues } from '@/lib/use-submit';

export default function AdminCustomersPage() {
  const [filter, setFilter] = useState({ q: '', blocked: '', page: 1 });
  const query = new URLSearchParams({ page: String(filter.page) });
  if (filter.q) query.set('q', filter.q);
  if (filter.blocked) query.set('blocked', filter.blocked);
  const { data, problem } = useLoad<AdminCustomerRow[]>(`/admin/customers?${query}`);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(formValues(event.currentTarget).q ?? '').trim();
    setFilter((f) => ({ ...f, q, page: 1 }));
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Customers</h1>
      <form onSubmit={search} className="flex items-end gap-3">
        <Field label="Name, email or phone" name="q" maxLength={80} />
        <Button variant="secondary">Search</Button>
      </form>
      <Select
        label="Show"
        name="blocked"
        value={filter.blocked}
        onChange={(e) => setFilter((f) => ({ ...f, blocked: e.target.value, page: 1 }))}
      >
        <option value="">Everyone</option>
        <option value="false">Active</option>
        <option value="true">Blocked</option>
      </Select>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">No customers found.</p>}
      {data?.map((c) => (
        <Link
          key={c.id}
          href={`/admin/customers/${c.id}`}
          className={`${card} flex justify-between gap-3`}
        >
          <div className="flex flex-col">
            <span className="font-medium">
              {c.name}
              {c.blocked && <> · Blocked</>}
              {!c.verified && <span className="opacity-70"> · email not confirmed</span>}
            </span>
            <span className="opacity-70">
              {c.email} · joined {when(c.joinedAt)}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="font-semibold">{formatPaise(c.spentPaise)}</span>
            <span>
              {c.orders} order{c.orders === 1 ? '' : 's'}
            </span>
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
