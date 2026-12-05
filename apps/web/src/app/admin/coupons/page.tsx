'use client';

import { useState, type FormEvent } from 'react';
import { couponSchema, formatPaise, rupeesToPaise, type AdminCoupon } from '@shop/shared';
import { AdminPage, card, useLoad } from '@/components/admin/use-load';
import { Alert, Button, Checkbox, Field, Select } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';

const describe = (c: AdminCoupon) =>
  c.type === 'PERCENT'
    ? `${c.value}% off${c.maxDiscountPaise ? ` (up to ${formatPaise(c.maxDiscountPaise)})` : ''}`
    : `${formatPaise(c.value)} off`;

export default function AdminCouponsPage() {
  const { data, problem, showError, reload } = useLoad<AdminCoupon[]>('/admin/coupons');
  /** null = form closed */
  const [editing, setEditing] = useState<AdminCoupon | 'new' | null>(null);

  function remove(c: AdminCoupon) {
    if (!window.confirm(`Delete the coupon ${c.code}?`)) return;
    api(`/admin/coupons/${c.id}`, { method: 'DELETE' }).then(reload, showError);
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Coupons</h1>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">No coupons yet.</p>}
      {data?.map((c) => (
        <article key={c.id} className={`${card} flex flex-wrap items-center gap-3`}>
          <div className="mr-auto">
            <p className="font-medium">
              {c.code} {!c.isActive && <span className="opacity-60">(off)</span>}
            </p>
            <p className="opacity-70">
              {describe(c)}
              {c.minOrderPaise > 0 && ` · orders from ${formatPaise(c.minOrderPaise)}`}
              {c.endsAt && ` · ends ${new Date(c.endsAt).toLocaleString('en-IN')}`}
              {` · used ${c.usedCount}${c.usageLimit ? ` of ${c.usageLimit}` : ''}`}
            </p>
          </div>
          <Button variant="secondary" onClick={() => setEditing(c)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => remove(c)}>
            Delete
          </Button>
        </article>
      ))}
      {editing ? (
        <CouponForm
          key={editing === 'new' ? 'new' : editing.id}
          coupon={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>Add coupon</Button>
      )}
    </main>
  );
}

/** The date inputs work in the admin's own time zone; the API stores UTC. */
function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function CouponForm({
  coupon,
  onSaved,
  onClose,
}: {
  coupon: AdminCoupon | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { submit, pending, error, fieldErrors } = useSubmit(couponSchema);
  const [type, setType] = useState(coupon?.type ?? 'PERCENT');
  const percent = type === 'PERCENT';
  const rupees = (paise: number | null | undefined) => (paise ? paise / 100 : '');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const v = formValues(event.currentTarget);
    const text = (key: string) => String(v[key] ?? '').trim();
    const paise = (key: string) => (text(key) ? rupeesToPaise(text(key)) : null);
    const when = (key: string) => (text(key) ? new Date(text(key)).toISOString() : null);
    const body = {
      code: text('code'),
      description: text('description'),
      type,
      value: percent ? Number(text('value')) : rupeesToPaise(text('value')),
      maxDiscountPaise: percent ? paise('maxDiscount') : null,
      minOrderPaise: paise('minOrder') ?? 0,
      startsAt: when('startsAt'),
      endsAt: when('endsAt'),
      usageLimit: text('usageLimit') ? Number(text('usageLimit')) : null,
      perUserLimit: Number(text('perUserLimit')),
      isActive: v.isActive === 'on',
    };
    void submit(body, async () => {
      await api(coupon ? `/admin/coupons/${coupon.id}` : '/admin/coupons', {
        method: coupon ? 'PATCH' : 'POST',
        body,
      });
      onSaved();
    });
  }

  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`} noValidate>
      <h2 className="text-lg font-semibold">{coupon ? `Edit ${coupon.code}` : 'New coupon'}</h2>
      <Field label="Code" name="code" defaultValue={coupon?.code} errors={fieldErrors.code} />
      <Field
        label="Note for yourself (optional)"
        name="description"
        defaultValue={coupon?.description ?? ''}
      />
      <Select
        label="Kind"
        name="type"
        value={type}
        onChange={(e) => setType(e.target.value as AdminCoupon['type'])}
      >
        <option value="PERCENT">Percentage off</option>
        <option value="FIXED">Fixed amount off</option>
      </Select>
      <Field
        key={type}
        label={percent ? 'Percent off (1 to 100)' : 'Amount off in ₹'}
        name="value"
        type="number"
        min={0}
        defaultValue={
          coupon && coupon.type === type ? (percent ? coupon.value : coupon.value / 100) : ''
        }
        errors={fieldErrors.value}
      />
      {percent && (
        <Field
          label="Largest discount in ₹ (optional)"
          name="maxDiscount"
          type="number"
          min={0}
          defaultValue={rupees(coupon?.maxDiscountPaise)}
          errors={fieldErrors.maxDiscountPaise}
        />
      )}
      <Field
        label="Smallest order in ₹ before GST (optional)"
        name="minOrder"
        type="number"
        min={0}
        defaultValue={rupees(coupon?.minOrderPaise)}
        errors={fieldErrors.minOrderPaise}
      />
      <Field
        label="Starts (optional)"
        name="startsAt"
        type="datetime-local"
        defaultValue={toLocalInput(coupon?.startsAt)}
      />
      <Field
        label="Ends (optional)"
        name="endsAt"
        type="datetime-local"
        defaultValue={toLocalInput(coupon?.endsAt)}
        errors={fieldErrors.endsAt}
      />
      <Field
        label="Total uses allowed (empty = unlimited)"
        name="usageLimit"
        type="number"
        min={1}
        defaultValue={coupon?.usageLimit ?? ''}
        errors={fieldErrors.usageLimit}
      />
      <Field
        label="Uses per customer"
        name="perUserLimit"
        type="number"
        min={1}
        defaultValue={coupon?.perUserLimit ?? 1}
        errors={fieldErrors.perUserLimit}
      />
      <Checkbox label="Switched on" name="isActive" defaultChecked={coupon?.isActive ?? true} />
      {error && <Alert>{error.message}</Alert>}
      <div className="flex gap-2">
        <Button disabled={pending}>Save coupon</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
