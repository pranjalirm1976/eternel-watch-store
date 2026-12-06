'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { formatPaise, type AdminCustomerDetail } from '@shop/shared';
import { AdminPage, section, useLoad } from '@/components/admin/use-load';
import { OrderRow, when } from '@/components/orders/OrderParts';
import { Alert, Button, Field } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues } from '@/lib/use-submit';

export default function AdminCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const { data, setData, problem, setProblem } = useLoad<AdminCustomerDetail>(
    `/admin/customers/${id}`,
  );
  const [busy, setBusy] = useState(false);

  async function setBlocked(blocked: boolean, reason: string | null) {
    setBusy(true);
    setProblem('');
    try {
      const res = await api<AdminCustomerDetail>(`/admin/customers/${id}/block`, {
        method: 'PATCH',
        body: { blocked, reason },
      });
      setData(res.data);
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  function block(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm('Block this customer? They are logged out and cannot log in or order.'))
      return;
    void setBlocked(true, String(formValues(event.currentTarget).reason ?? ''));
  }

  return (
    <main className={AdminPage}>
      <Link href="/admin/customers" className="text-sm underline underline-offset-4">
        ← Customers
      </Link>
      {problem && <Alert>{problem}</Alert>}
      {!data && !problem && <p>Loading…</p>}
      {data && (
        <>
          <h1 className="text-2xl font-semibold">{data.name}</h1>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="opacity-70">Email</dt>
            <dd>
              {data.email}
              {!data.verified && ' (not confirmed)'}
            </dd>
            <dt className="opacity-70">Phone</dt>
            <dd>{data.phone ?? '—'}</dd>
            <dt className="opacity-70">Joined</dt>
            <dd>{when(data.joinedAt)}</dd>
            <dt className="opacity-70">Orders</dt>
            <dd>
              {data.orders}, {formatPaise(data.spentPaise)} in all
            </dd>
            <dt className="opacity-70">Saved addresses</dt>
            <dd>{data.addresses}</dd>
            <dt className="opacity-70">Reviews</dt>
            <dd>{data.reviews}</dd>
            <dt className="opacity-70">Account</dt>
            <dd>{data.role === 'ADMIN' ? 'Admin' : data.blocked ? 'Blocked' : 'Active'}</dd>
          </dl>

          {data.role === 'CUSTOMER' &&
            (data.blocked ? (
              <div>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void setBlocked(false, null)}
                >
                  Unblock
                </Button>
              </div>
            ) : (
              <details>
                <summary className="cursor-pointer text-sm">Block this customer</summary>
                <form onSubmit={block} className="mt-3 flex items-end gap-3">
                  <Field label="Reason (kept in the activity log)" name="reason" maxLength={200} />
                  <Button variant="secondary" disabled={busy}>
                    Block
                  </Button>
                </form>
              </details>
            ))}

          <div className={section}>
            <h2 className="font-semibold">Latest orders</h2>
            {data.recentOrders.length === 0 && <p className="text-sm opacity-70">No orders yet.</p>}
            {data.recentOrders.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`}>
                <OrderRow order={o} />
              </Link>
            ))}
            <Link
              href={`/admin/activity?entity=customer&entityId=${data.id}`}
              className="text-sm underline"
            >
              Activity for this customer
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
