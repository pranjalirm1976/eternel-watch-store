'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import type { AdminProductRow } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { Alert, Button, Field } from '@/components/ui/form';
import { formValues } from '@/lib/use-submit';

export default function AdminProductsPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (q) params.set('q', q);
  const { data, problem } = useLoad<AdminProductRow[]>(`/admin/products?${params}`);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQ(String(formValues(event.currentTarget).q).trim());
  }

  return (
    <main className={AdminPage}>
      <div className="flex items-center justify-between">
        <h1>Products</h1>
        <Link href="/admin/products/new" className="text-sm underline underline-offset-4">
          New product
        </Link>
      </div>
      <form onSubmit={search} className="flex max-w-xl items-end gap-3 [&>label]:flex-1">
        <Field label="Search by title or SKU" name="q" />
        <Button variant="secondary">Search</Button>
      </form>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm text-mist">No products found.</p>}
      {data?.map((p) => (
        <Link key={p.id} href={`/admin/products/${p.id}`} className={card}>
          <p className="font-medium">
            {p.title} <span className="text-mist">({p.status.toLowerCase()})</span>
          </p>
          <p className="text-mist">
            {p.categoryName} · {p.variantCount} variant{p.variantCount === 1 ? '' : 's'} ·{' '}
            {p.totalStock} in stock
            {p.lowStock && <span className="text-error"> · low stock</span>}
          </p>
        </Link>
      ))}
      <div className="flex gap-2">
        {page > 1 && (
          <Button variant="secondary" onClick={() => setPage(page - 1)}>
            Previous
          </Button>
        )}
        {data?.length === 20 && (
          <Button variant="secondary" onClick={() => setPage(page + 1)}>
            Next
          </Button>
        )}
      </div>
    </main>
  );
}
