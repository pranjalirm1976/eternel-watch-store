'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import {
  formatPaise,
  RETURN_REASONS,
  type OrderDetail,
  type ReturnReason,
  type ReturnStatus,
  type ReturnType,
  type ReturnView,
} from '@shop/shared';
import { card, section } from '@/components/admin/use-load';
import { Button, Select, TextArea } from '@/components/ui/form';
import { when } from './OrderParts';

const STATUS_TEXT: Record<ReturnStatus, string> = {
  REQUESTED: 'Waiting for the shop to look at it',
  APPROVED: 'Approved: waiting for the items to be sent back',
  PICKED_UP: 'On its way back to the shop',
  RECEIVED: 'Received by the shop',
  REFUNDED: 'Refunded',
  EXCHANGED: 'Replacement sent',
  REJECTED: 'Not accepted',
  CANCELLED: 'Withdrawn',
};

const KIND: Record<ReturnType, string> = { REFUND: 'Return for refund', EXCHANGE: 'Exchange' };

/** Every return and exchange on an order. `actions` adds buttons under each one. */
export function ReturnList({
  returns,
  actions,
  shopView = false,
}: {
  returns: ReturnView[];
  /** Admin: also show what went back on sale. */
  shopView?: boolean;
  actions?: (r: ReturnView) => ReactNode;
}) {
  if (!returns.length) return null;
  return (
    <div className={section}>
      <h2 className="font-semibold">Returns and exchanges</h2>
      {returns.map((r) => (
        <article key={r.id} className={`${card} flex flex-col gap-2`}>
          <div className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">
              {KIND[r.type]} · {when(r.createdAt)}
            </span>
            <span>{STATUS_TEXT[r.status]}</span>
          </div>
          <ul>
            {r.items.map((i) => (
              <li key={i.id}>
                {i.quantity} × {i.productTitle}
                {i.variantLabel && (
                  <>
                    {' '}
                    ({i.variantLabel}
                    {i.exchangeLabel && <> → {i.exchangeLabel}</>})
                  </>
                )}
                {shopView && i.restocked && <span className="opacity-70"> · back in stock</span>}
              </li>
            ))}
          </ul>
          <span className="opacity-70">
            Reason: {RETURN_REASONS[r.reason] ?? r.reason}
            {r.customerNote && <> · “{r.customerNote}”</>}
          </span>
          {r.refundAmountPaise !== null && (
            <span>
              Refund {formatPaise(r.refundAmountPaise)}
              {r.refund && (
                <>
                  {' '}
                  ·{' '}
                  {r.refund.method === 'RAZORPAY'
                    ? 'to the card or UPI paid with'
                    : 'by bank or UPI transfer'}{' '}
                  ·{' '}
                  {r.refund.status === 'PROCESSED'
                    ? 'sent'
                    : r.refund.status === 'FAILED'
                      ? 'failed, being retried'
                      : 'pending'}
                  {r.refund.reference && <> · reference {r.refund.reference}</>}
                </>
              )}
            </span>
          )}
          {r.adminNote && <span>Note from the shop: {r.adminNote}</span>}
          {actions?.(r)}
        </article>
      ))}
    </div>
  );
}

interface Pick {
  on: boolean;
  quantity: number;
  size: string;
}

/** The customer's request: which items, why, and refund or another case size. */
export function ReturnForm({
  order,
  busy,
  onSubmit,
}: {
  order: OrderDetail;
  busy: boolean;
  onSubmit: (body: object) => void;
}) {
  const returnable = order.returnable!;
  const [type, setType] = useState<ReturnType>('REFUND');
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [problem, setProblem] = useState('');
  const lines = returnable.items.map((r) => ({
    ...r,
    item: order.items.find((i) => i.id === r.orderItemId)!,
    pick: picks[r.orderItemId] ?? { on: false, quantity: 1, size: '' },
  }));
  const set = (id: string, change: Partial<Pick>) =>
    setPicks((p) => ({
      ...p,
      [id]: { ...(p[id] ?? { on: false, quantity: 1, size: '' }), ...change },
    }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chosen = lines.filter((l) => l.pick.on);
    if (!chosen.length) return setProblem('Choose at least one item');
    if (type === 'EXCHANGE' && chosen.some((l) => !l.pick.size)) {
      return setProblem('Choose the new case size for each watch');
    }
    setProblem('');
    onSubmit({
      type,
      reason: form.get('reason') as ReturnReason,
      note: String(form.get('note') ?? ''),
      items: chosen.map((l) => ({
        orderItemId: l.orderItemId,
        quantity: l.pick.quantity,
        ...(type === 'EXCHANGE' ? { exchangeVariantId: l.pick.size } : {}),
      })),
    });
  }

  return (
    <form onSubmit={submit} className={section}>
      <h2 className="font-semibold">Return or exchange</h2>
      <p className="text-sm opacity-70">
        You can ask until {when(returnable.until)}. Refunds cover the items and their GST; shipping
        {order.codFeePaise > 0 ? ' and the Cash on Delivery fee are' : ' is'} not refunded.
      </p>
      <fieldset className="flex gap-4 text-sm">
        <legend className="sr-only">What would you like?</legend>
        {(['REFUND', 'EXCHANGE'] as const).map((t) => (
          <label key={t} className="flex items-center gap-2">
            <input type="radio" name="type" checked={type === t} onChange={() => setType(t)} />
            {t === 'REFUND' ? 'Refund' : 'Another case size'}
          </label>
        ))}
      </fieldset>
      {lines.map(({ orderItemId, quantity, sizes, item, pick }) => (
        <div key={orderItemId} className={`${card} flex flex-wrap items-center gap-3`}>
          <label className="mr-auto flex items-center gap-2">
            <input
              type="checkbox"
              checked={pick.on}
              onChange={(e) => set(orderItemId, { on: e.target.checked })}
            />
            {item.productTitle} {item.variantLabel && `(${item.variantLabel})`}
          </label>
          {pick.on && quantity > 1 && (
            <label className="flex items-center gap-2">
              Quantity
              <select
                value={pick.quantity}
                onChange={(e) => set(orderItemId, { quantity: Number(e.target.value) })}
                className="rounded-md border border-black/20 bg-transparent px-2 py-1 dark:border-white/25"
              >
                {Array.from({ length: quantity }, (_, n) => (
                  <option key={n + 1}>{n + 1}</option>
                ))}
              </select>
            </label>
          )}
          {pick.on &&
            type === 'EXCHANGE' &&
            (sizes.length ? (
              <label className="flex items-center gap-2">
                New case size
                <select
                  value={pick.size}
                  onChange={(e) => set(orderItemId, { size: e.target.value })}
                  className="rounded-md border border-black/20 bg-transparent px-2 py-1 dark:border-white/25"
                >
                  <option value="">Choose</option>
                  {sizes.map((s) => (
                    <option key={s.variantId} value={s.variantId} disabled={!s.inStock}>
                      {s.label}
                      {s.inStock ? '' : ' (sold out)'}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="opacity-70">No other case size to swap to</span>
            ))}
        </div>
      ))}
      <Select label="Reason" name="reason" defaultValue="CHANGED_MIND">
        {Object.entries(RETURN_REASONS).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>
      <TextArea label="Anything we should know? (optional)" name="note" rows={3} maxLength={500} />
      {problem && <p className="text-sm text-red-600">{problem}</p>}
      <div>
        <Button disabled={busy}>Send request</Button>
      </div>
    </form>
  );
}
