'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import type { OrderDetail } from '@shop/shared';
import { useLoad } from '@/components/admin/use-load';
import { useCart } from '@/components/cart/CartProvider';
import { OrderBody } from '@/components/orders/OrderParts';
import { ReturnForm, ReturnList } from '@/components/orders/Returns';
import { Shipments } from '@/components/orders/Shipments';
import { payForOrder } from '@/components/orders/payment';
import { Alert, Button, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { refresh } = useCart();
  const { data, problem, setProblem, reload } = useLoad<OrderDetail>(`/me/orders/${id}`);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setProblem('');
    setBusy(true);
    let failure = '';
    try {
      await action();
    } catch (err) {
      failure = (err as Error).message;
    }
    await reload();
    await refresh().catch(() => {});
    if (failure) setProblem(failure);
    setBusy(false);
  }

  function cancel() {
    if (!window.confirm('Cancel this order?')) return;
    void run(() => api(`/me/orders/${id}/cancel`, { method: 'POST', body: {} }));
  }

  return (
    <Page title={data ? `Order ${data.orderNumber}` : 'Order'}>
      <Link href="/account/orders" className="text-sm underline underline-offset-4">
        ← My orders
      </Link>
      {problem && <Alert>{problem}</Alert>}
      {!data && !problem && <p>Loading…</p>}
      {data && (
        <>
          {data.status === 'PENDING_PAYMENT' && (
            <p className="text-sm">
              Waiting for payment. The items are held for a short time. If money has already left
              your account, don&apos;t pay again: this page will update within a few minutes.
            </p>
          )}
          <OrderBody order={data} />
          <Shipments shipments={data.shipments} />
          <ReturnList
            returns={data.returns}
            actions={(r) =>
              r.status === 'REQUESTED' && (
                <div>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm('Withdraw this request?')) return;
                      void run(() =>
                        api(`/me/orders/${id}/returns/${r.id}/cancel`, {
                          method: 'POST',
                          body: {},
                        }),
                      );
                    }}
                  >
                    Withdraw request
                  </Button>
                </div>
              )
            }
          />
          {data.returnable && (
            <ReturnForm
              key={data.returns.length}
              order={data}
              busy={busy}
              onSubmit={(body) =>
                void run(() => api(`/me/orders/${id}/returns`, { method: 'POST', body }))
              }
            />
          )}
          <div className="flex gap-3">
            {data.payment && (
              <Button disabled={busy} onClick={() => void run(() => payForOrder(data))}>
                Pay now
              </Button>
            )}
            {data.canCancel && (
              <Button variant="secondary" disabled={busy} onClick={cancel}>
                Cancel order
              </Button>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
