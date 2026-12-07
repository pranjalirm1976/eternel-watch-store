'use client';

import { useState, type FormEvent } from 'react';
import {
  formatPaise,
  rupeesToPaise,
  stockAdjustSchema,
  variantCreateSchema,
  variantUpdateSchema,
  type AdminProduct,
  type AdminVariant,
  type StockMovement,
} from '@shop/shared';
import { Alert, Button, Checkbox, Field, Select } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import type { SectionProps } from './ColorsSection';
import { card, section, useLoad } from './use-load';

const label = (v: AdminVariant, product: AdminProduct) =>
  [product.colors.find((c) => c.id === v.colorId)?.name, v.size].filter(Boolean).join(' / ') ||
  'Standard';

export function VariantsSection({ product, onChange }: SectionProps) {
  /** null = form closed */
  const [editing, setEditing] = useState<AdminVariant | 'new' | null>(null);
  const [stockFor, setStockFor] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const stockVariant = product.variants.find((v) => v.id === stockFor);

  function remove(v: AdminVariant) {
    if (!window.confirm(`Delete ${v.sku}?`)) return;
    setProblem('');
    api<AdminProduct>(`/admin/variants/${v.id}`, { method: 'DELETE' }).then(
      (res) => onChange(res.data),
      (err: Error) => setProblem(err.message),
    );
  }

  return (
    <section className={section}>
      <h2 className="text-lg font-semibold">Variants, prices and stock</h2>
      {product.variants.length === 0 && (
        <p className="text-sm opacity-70">Add at least one variant before publishing.</p>
      )}
      {product.variants.map((v) => (
        <div key={v.id} className={`${card} flex flex-wrap items-center gap-3`}>
          <div className="mr-auto">
            <p className="font-medium">
              {label(v, product)} {!v.isActive && <span className="opacity-60">(off)</span>}
            </p>
            <p className="opacity-70">
              {v.sku} · {formatPaise(v.pricePaise)} ·{' '}
              <span className={v.stock <= v.lowStockThreshold ? 'text-red-600' : ''}>
                {v.stock} in stock
              </span>
            </p>
          </div>
          <Button variant="secondary" onClick={() => setStockFor(v.id)}>
            Stock
          </Button>
          <Button variant="secondary" onClick={() => setEditing(v)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => remove(v)}>
            Delete
          </Button>
        </div>
      ))}
      {problem && <Alert>{problem}</Alert>}

      {stockVariant && (
        <StockPanel
          key={stockVariant.id}
          variant={stockVariant}
          title={label(stockVariant, product)}
          onChange={onChange}
          onClose={() => setStockFor(null)}
        />
      )}

      {editing ? (
        <VariantForm
          key={editing === 'new' ? 'new' : editing.id}
          product={product}
          variant={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            onChange(saved);
          }}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>Add variant</Button>
      )}
    </section>
  );
}

function VariantForm({
  product,
  variant,
  onSaved,
  onClose,
}: {
  product: AdminProduct;
  variant: AdminVariant | null;
  onSaved: (product: AdminProduct) => void;
  onClose: () => void;
}) {
  const { submit, pending, error, fieldErrors } = useSubmit(
    variant ? variantUpdateSchema : variantCreateSchema,
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    const body = {
      sku: values.sku,
      size: values.size,
      colorId: values.colorId ?? '',
      // Typed in rupees, stored in paise.
      pricePaise: rupeesToPaise(String(values.price)),
      compareAtPricePaise: values.compareAt ? rupeesToPaise(String(values.compareAt)) : null,
      weightGrams: Number(values.weightGrams),
      lowStockThreshold: Number(values.lowStockThreshold),
      isActive: values.isActive === 'on',
      ...(variant ? {} : { stock: Number(values.stock) }),
    };
    void submit(body, async () => {
      const { data } = await api<AdminProduct>(
        variant ? `/admin/variants/${variant.id}` : `/admin/products/${product.id}/variants`,
        { method: variant ? 'PATCH' : 'POST', body },
      );
      onSaved(data);
    });
  }

  const rupees = (paise: number | null | undefined) => (paise ? paise / 100 : '');

  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`} noValidate>
      <h3 className="font-semibold">{variant ? `Edit ${variant.sku}` : 'New variant'}</h3>
      {product.colors.length > 0 && (
        <Select label="Colour" name="colorId" defaultValue={variant?.colorId ?? ''}>
          <option value="">(none)</option>
          {product.colors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
      <Field
        label="Case size, like 40 mm (optional)"
        name="size"
        defaultValue={variant?.size ?? ''}
      />
      <Field
        label="SKU (your stock code)"
        name="sku"
        defaultValue={variant?.sku}
        errors={fieldErrors.sku}
      />
      <Field
        label="Selling price in ₹, without GST"
        name="price"
        type="number"
        step="0.01"
        min={0}
        defaultValue={rupees(variant?.pricePaise)}
        errors={fieldErrors.pricePaise}
      />
      <Field
        label="Original price in ₹ (optional, shown struck through)"
        name="compareAt"
        type="number"
        step="0.01"
        min={0}
        defaultValue={rupees(variant?.compareAtPricePaise)}
        errors={fieldErrors.compareAtPricePaise}
      />
      {!variant && (
        <Field
          label="Opening stock"
          name="stock"
          type="number"
          min={0}
          defaultValue={0}
          errors={fieldErrors.stock}
        />
      )}
      <Field
        label="Weight in grams (for shipping)"
        name="weightGrams"
        type="number"
        min={1}
        defaultValue={variant?.weightGrams ?? 500}
        errors={fieldErrors.weightGrams}
      />
      <Field
        label="Warn me when stock reaches"
        name="lowStockThreshold"
        type="number"
        min={0}
        defaultValue={variant?.lowStockThreshold ?? 5}
        errors={fieldErrors.lowStockThreshold}
      />
      <Checkbox
        label="Available to buy"
        name="isActive"
        defaultChecked={variant?.isActive ?? true}
      />
      {error && <Alert>{error.message}</Alert>}
      <div className="flex gap-2">
        <Button disabled={pending}>Save variant</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function StockPanel({
  variant,
  title,
  onChange,
  onClose,
}: {
  variant: AdminVariant;
  title: string;
  onChange: (product: AdminProduct) => void;
  onClose: () => void;
}) {
  const history = useLoad<StockMovement[]>(`/admin/variants/${variant.id}/movements`);
  const { submit, pending, error, fieldErrors } = useSubmit(stockAdjustSchema);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = formValues(form);
    const body = { ...values, change: Number(values.change) };
    void submit(body, async () => {
      const { data } = await api<AdminProduct>(`/admin/variants/${variant.id}/stock`, {
        method: 'POST',
        body,
      });
      onChange(data);
      form.reset();
      await history.reload();
    });
  }

  return (
    <div className={`${card} flex flex-col gap-3`}>
      <h3 className="font-semibold">
        Stock of {title}: {variant.stock}
      </h3>
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <Field
          label="Add or remove (use - to remove)"
          name="change"
          type="number"
          errors={fieldErrors.change}
        />
        <Select label="Why" name="reason" defaultValue="RESTOCK">
          <option value="RESTOCK">New stock arrived</option>
          <option value="ADJUSTMENT">Correction (damage, recount…)</option>
        </Select>
        <Field label="Note (optional)" name="note" />
        {error && <Alert>{error.message}</Alert>}
        <div className="flex gap-2">
          <Button disabled={pending}>Update stock</Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </form>
      {history.problem && <Alert>{history.problem}</Alert>}
      <ul className="opacity-70">
        {history.data?.map((m) => (
          <li key={m.id}>
            {new Date(m.createdAt).toLocaleString('en-IN')}: {m.change > 0 ? '+' : ''}
            {m.change} ({m.reason.toLowerCase().replace('_', ' ')})
            {m.actorName && ` by ${m.actorName}`}
            {m.note && `, ${m.note}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
