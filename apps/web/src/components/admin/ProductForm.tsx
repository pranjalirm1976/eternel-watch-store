'use client';

import { useState, type FormEvent } from 'react';
import {
  CASE_MATERIALS,
  DEFAULT_GST_RATE,
  GST_RATES,
  MOVEMENTS,
  PRODUCT_STATUSES,
  productSchema,
  STRAP_MATERIALS,
  type AdminCategory,
  type AdminProduct,
} from '@shop/shared';
import { Alert, Button, Checkbox, Field, Select, TextArea } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import { categoryPath } from './GroupManager';
import { useLoad } from './use-load';

const SPEC_LISTS = [
  ['movement', 'Movement', MOVEMENTS],
  ['caseMaterial', 'Case material', CASE_MATERIALS],
  ['strapMaterial', 'Strap', STRAP_MATERIALS],
] as const;

export function ProductForm({
  product,
  onSaved,
}: {
  product: AdminProduct | null;
  onSaved: (saved: AdminProduct) => void;
}) {
  const { data: categories, problem } = useLoad<AdminCategory[]>('/admin/categories');
  const { submit, pending, error, fieldErrors } = useSubmit(productSchema);
  const [saved, setSaved] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const values = formValues(event.currentTarget);
    const body = {
      ...values,
      gstRate: Number(values.gstRate),
      waterResistanceM: values.waterResistanceM ? Number(values.waterResistanceM) : null,
      warrantyMonths: values.warrantyMonths ? Number(values.warrantyMonths) : null,
      isFeatured: values.isFeatured === 'on',
    };
    void submit(body, async () => {
      const { data } = await api<AdminProduct>(
        product ? `/admin/products/${product.id}` : '/admin/products',
        { method: product ? 'PATCH' : 'POST', body },
      );
      setSaved(true);
      onSaved(data);
    });
  }

  if (problem) return <Alert>{problem}</Alert>;
  if (!categories) return <p>Loading…</p>;
  if (categories.length === 0) return <Alert>Create a category first.</Alert>;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <Field label="Title" name="title" defaultValue={product?.title} errors={fieldErrors.title} />
      <TextArea
        label="Description"
        name="description"
        defaultValue={product?.description}
        errors={fieldErrors.description}
      />
      <Field label="Brand (optional)" name="brand" defaultValue={product?.brand ?? ''} />
      <Field
        label="Link name (leave empty to make one)"
        name="slug"
        defaultValue={product?.slug}
        errors={fieldErrors.slug}
      />
      <Select
        label="Category"
        name="categoryId"
        defaultValue={product?.categoryId ?? ''}
        errors={fieldErrors.categoryId}
      >
        <option value="">Choose…</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {categoryPath(c, categories)}
          </option>
        ))}
      </Select>
      <Select label="GST rate" name="gstRate" defaultValue={product?.gstRate ?? DEFAULT_GST_RATE}>
        {GST_RATES.map((rate) => (
          <option key={rate} value={rate}>
            {rate}%
          </option>
        ))}
      </Select>
      <Field
        label="HSN code (watches: 9102, or 9101 for precious metal cases)"
        name="hsnCode"
        defaultValue={product?.hsnCode ?? ''}
        errors={fieldErrors.hsnCode}
      />
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">
          Specifications (all optional; the case size goes on each variant)
        </legend>
        {SPEC_LISTS.map(([name, label, options]) => (
          <Select
            key={name}
            label={label}
            name={name}
            defaultValue={product?.[name] ?? ''}
            errors={fieldErrors[name]}
          >
            <option value="">Not given</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        ))}
        <Field
          label="Crystal"
          name="crystal"
          maxLength={40}
          placeholder="Sapphire"
          defaultValue={product?.crystal ?? ''}
          errors={fieldErrors.crystal}
        />
        <Field
          label="Water resistance (metres)"
          name="waterResistanceM"
          type="number"
          min={1}
          defaultValue={product?.waterResistanceM ?? ''}
          errors={fieldErrors.waterResistanceM}
        />
        <Field
          label="Warranty (months)"
          name="warrantyMonths"
          type="number"
          min={1}
          defaultValue={product?.warrantyMonths ?? ''}
          errors={fieldErrors.warrantyMonths}
        />
      </fieldset>
      {product ? (
        <Select label="Status" name="status" defaultValue={product.status}>
          {PRODUCT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toLowerCase()}
            </option>
          ))}
        </Select>
      ) : (
        <p className="text-sm opacity-70">
          Saved as a draft. Add a variant, then change the status to publish it.
        </p>
      )}
      <Checkbox
        label="Show under Featured on the home page"
        name="isFeatured"
        defaultChecked={product?.isFeatured}
      />
      {error && <Alert>{error.message}</Alert>}
      {saved && <Alert tone="success">Saved</Alert>}
      <Button disabled={pending}>{product ? 'Save product' : 'Create product'}</Button>
    </form>
  );
}
