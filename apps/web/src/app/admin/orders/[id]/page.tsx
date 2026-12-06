'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { formatPaise, type AdminOrderDetail, type AdminOrderStatus } from '@shop/shared';
import { AdminPage, card, section, useLoad } from '@/components/admin/use-load';
import { ReturnActions, ShipForm } from '@/components/admin/OrderShipping';
import { label, OrderBody, when } from '@/components/orders/OrderParts';
import { ReturnList } from '@/components/orders/Returns';
import { Shipments } from '@/components/orders/Shipments';
import { Alert, Button } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export default function AdminOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, setData, problem, setProblem, reload } = useLoad<AdminOrderDetail>(
    `/admin/orders/${id}`,
  );
  const [busy, setBusy] = useState(false);

  async function run(path: string, method: 'POST' | 'PATCH', body: object) {
    setProblem('');
    setBusy(true);
    try {
      setData((await api<AdminOrderDetail>(`/admin/orders/${id}${path}`, { method, body })).data);
    } catch (err) {
      await reload();
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  function move(status: AdminOrderStatus) {
    if (status === 'CANCELLED' && !window.confirm('Cancel this order? Stock is returned.')) return;
    void run('/status', 'PATCH', { status });
  }

  return (
    <main className={AdminPage}>
      <Link href="/admin/orders" className="text-sm underline underline-offset-4">
        ← Orders
      </Link>
      {problem && <Alert>{problem}</Alert>}
      {!data && !problem && <p>Loading…</p>}
      {data && (
        <>
          <h1 className="text-2xl font-semibold">{data.orderNumber}</h1>
          <p className="text-sm">
            {data.customer.name} ({data.customer.email})
          </p>
          {data.nextStatuses.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {data.nextStatuses.map((s) => (
                <Button
                  key={s}
                  variant={s === 'CANCELLED' ? 'secondary' : 'primary'}
                  disabled={busy}
                  onClick={() => move(s)}
                >
                  {s === 'CANCELLED' ? 'Cancel order' : `Mark ${label(s).toLowerCase()}`}
                </Button>
              ))}
            </div>
          )}
          {data.shipping.canShip && (
            <div className={section}>
              <h2 className="font-semibold">Send the order</h2>
              <ShipForm
                shiprocket={data.shipping.shiprocket}
                busy={busy}
                button="Book courier"
                onShip={(body) => void run('/shipments', 'POST', body)}
              />
            </div>
          )}
          <OrderBody order={data} />
          <Shipments
            shipments={data.shipments}
            busy={busy}
            onRefresh={(shipmentId) => void run(`/shipments/${shipmentId}/refresh`, 'POST', {})}
          />
          <ReturnList
            returns={data.returns}
            shopView
            actions={(r) => (
              <ReturnActions
                order={data}
                request={r}
                busy={busy}
                run={(path, body) => void run(path, 'POST', body)}
              />
            )}
          />
          {data.razorpayPaymentIds.length > 0 && (
            <p className="text-sm">Razorpay payment: {data.razorpayPaymentIds.join(', ')}</p>
          )}
          {data.refunds.length > 0 && (
            <div className={section}>
              <h2 className="font-semibold">Refunds</h2>
              {data.refunds.map((r) => (
                <article key={r.id} className={`${card} flex items-center gap-3`}>
                  <span className="mr-auto">
                    {formatPaise(r.amountPaise)} · {label(r.status)} · {when(r.createdAt)}
                    {r.method === 'MANUAL' && <> · bank/UPI transfer</>}
                    {r.reference && <> · ref {r.reference}</>}
                    {r.reason && <> · {r.reason}</>}
                  </span>
                  {r.method === 'RAZORPAY' && r.status !== 'PROCESSED' && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void run(`/refunds/${r.id}/retry`, 'POST', {})}
                    >
                      Retry
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
