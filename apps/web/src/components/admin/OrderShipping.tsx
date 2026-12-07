'use client';

import { useState, type FormEvent } from 'react';
import type { AdminOrderDetail, ReturnView } from '@shop/shared';
import { Button, Checkbox, Field, Select, TextArea } from '@/components/ui/form';
import { formValues } from '@/lib/use-submit';

type Run = (path: string, body: object) => void;

/** Courier name, tracking number and link, as the courier gave them. */
function ManualCourier() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Courier" name="courierName" required minLength={2} maxLength={60} />
      <Field label="Tracking number (AWB)" name="awbCode" required pattern="[A-Za-z0-9\-]{4,40}" />
      <Field
        label="Tracking link (optional)"
        name="trackingUrl"
        type="url"
        placeholder="https://"
      />
    </div>
  );
}

const courierValues = (form: HTMLFormElement) => {
  const v = formValues(form);
  return { courierName: v.courierName, awbCode: v.awbCode, trackingUrl: v.trackingUrl || null };
};

/** Sending a parcel: book through Shiprocket, or record a courier arranged by hand. */
export function ShipForm({
  shiprocket,
  busy,
  button,
  onShip,
}: {
  shiprocket: boolean;
  busy: boolean;
  button: string;
  onShip: (body: object) => void;
}) {
  function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onShip({ mode: 'MANUAL', ...courierValues(event.currentTarget) });
  }
  return (
    <div className="flex flex-col gap-3">
      {shiprocket && (
        <div>
          <Button disabled={busy} onClick={() => onShip({ mode: 'SHIPROCKET' })}>
            {button} with Shiprocket
          </Button>
        </div>
      )}
      <details open={!shiprocket}>
        <summary className="cursor-pointer text-sm">
          {shiprocket ? 'Or enter a courier by hand' : 'Enter the courier'}
        </summary>
        <form onSubmit={manual} className="mt-3 flex flex-col gap-3">
          <ManualCourier />
          <div>
            <Button variant={shiprocket ? 'secondary' : 'primary'} disabled={busy}>
              Mark as sent
            </Button>
          </div>
        </form>
      </details>
    </div>
  );
}

/** What the shop can do next with one return or exchange. */
export function ReturnActions({
  order,
  request,
  busy,
  run,
}: {
  order: AdminOrderDetail;
  request: ReturnView;
  busy: boolean;
  run: Run;
}) {
  const [pickup, setPickup] = useState(order.shipping.returnPickup ? 'SHIPROCKET' : 'CUSTOMER');
  const path = `/returns/${request.id}`;
  const status = request.status;

  function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const note = String(formValues(form).note ?? '');
    run(`${path}/approve`, { pickup, note, ...(pickup === 'MANUAL' ? courierValues(form) : {}) });
  }

  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm('Refuse this request? The customer is told why.')) return;
    run(`${path}/reject`, { note: formValues(event.currentTarget).note });
  }

  function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(`${path}/receive`, {
      items: request.items.map((i) => ({
        returnItemId: i.id,
        restock: form.get(`restock-${i.id}`) === 'on',
      })),
      note: String(form.get('note') ?? ''),
    });
  }

  function refundSent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(`${path}/refund-sent`, { reference: formValues(event.currentTarget).reference });
  }

  const pendingTransfer =
    status === 'RECEIVED' &&
    request.refund?.method === 'MANUAL' &&
    request.refund.status === 'PENDING';

  return (
    <div className="flex flex-col gap-4 border-t border-black/10 pt-3 dark:border-white/15">
      {status === 'REQUESTED' && (
        <form onSubmit={approve} className="flex flex-col gap-3">
          <Select
            label="How it comes back"
            name="pickup"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
          >
            {order.shipping.returnPickup && (
              <option value="SHIPROCKET">Book a pickup with Shiprocket</option>
            )}
            <option value="MANUAL">A courier I arranged</option>
            <option value="CUSTOMER">The customer sends it</option>
          </Select>
          {pickup === 'MANUAL' && <ManualCourier />}
          <Field label="Note to the customer (optional)" name="note" maxLength={300} />
          <div>
            <Button disabled={busy}>Approve</Button>
          </div>
        </form>
      )}

      {(status === 'APPROVED' || status === 'PICKED_UP') && (
        <form onSubmit={receive} className="flex flex-col gap-2">
          <span className="font-medium">The parcel has arrived and been checked</span>
          {request.items.map((i) => (
            <Checkbox
              key={i.id}
              name={`restock-${i.id}`}
              defaultChecked
              label={`${i.quantity} × ${i.productTitle} (${i.variantLabel}) can be sold again`}
            />
          ))}
          <Field label="Note (optional)" name="note" maxLength={300} />
          <div>
            <Button disabled={busy}>
              {request.type === 'REFUND' ? 'Mark received and refund' : 'Mark received'}
            </Button>
          </div>
        </form>
      )}

      {pendingTransfer && (
        <form onSubmit={refundSent} className="flex items-end gap-3">
          <Field
            label="Bank or UPI transfer reference"
            name="reference"
            required
            minLength={3}
            maxLength={100}
          />
          <Button disabled={busy}>Record refund sent</Button>
        </form>
      )}

      {status === 'RECEIVED' && request.type === 'EXCHANGE' && (
        <span className="font-medium">
          Send the replacement (
          {request.items.map((i) => `${i.quantity} × ${i.exchangeLabel}`).join(', ')})
        </span>
      )}
      {status === 'RECEIVED' && request.type === 'EXCHANGE' && (
        <ShipForm
          shiprocket={order.shipping.shiprocket}
          busy={busy}
          button="Send the replacement"
          onShip={(body) => run(`${path}/ship`, body)}
        />
      )}

      {(status === 'REQUESTED' || status === 'APPROVED') && (
        <details>
          <summary className="cursor-pointer text-sm">Refuse this request</summary>
          <form onSubmit={reject} className="mt-3 flex flex-col gap-3">
            <TextArea
              label="Why (sent to the customer)"
              name="note"
              rows={2}
              required
              minLength={3}
              maxLength={300}
            />
            <div>
              <Button variant="secondary" disabled={busy}>
                Refuse
              </Button>
            </div>
          </form>
        </details>
      )}
    </div>
  );
}
