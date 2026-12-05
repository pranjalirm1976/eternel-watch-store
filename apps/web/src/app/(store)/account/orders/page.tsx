'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { OrderSummary } from '@shop/shared';
import { useLoad } from '@/components/admin/use-load';
import { OrderRow } from '@/components/orders/OrderParts';
import { Pager } from '@/components/orders/Pager';
import { Alert, Page } from '@/components/ui/form';

export default function OrdersPage() {
  const [page, setPage] = useState(1);
  const { data, problem } = useLoad<OrderSummary[]>(`/me/orders?page=${page}`);

  return (
    <Page title="My orders">
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && (
        <p className="text-sm opacity-70">
          No orders yet.{' '}
          <Link href="/products" className="underline">
            Browse products
          </Link>
        </p>
      )}
      {data?.map((order) => (
        <Link key={order.id} href={`/account/orders/${order.id}`}>
          <OrderRow order={order} />
        </Link>
      ))}
      {data && <Pager page={page} count={data.length} onPage={setPage} />}
    </Page>
  );
}
