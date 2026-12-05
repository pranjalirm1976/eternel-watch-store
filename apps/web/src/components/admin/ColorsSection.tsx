'use client';

import { useState, type FormEvent } from 'react';
import { colorSchema, type AdminProduct, type ProductColor } from '@shop/shared';
import { Alert, Button, Field } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import { card, section } from './use-load';

export interface SectionProps {
  product: AdminProduct;
  onChange: (product: AdminProduct) => void;
}

export function ColorsSection({ product, onChange }: SectionProps) {
  const [editing, setEditing] = useState<ProductColor | null>(null);
  const [formKey, setFormKey] = useState(0);
  const { submit, pending, error, fieldErrors } = useSubmit(colorSchema);
  const [problem, setProblem] = useState('');
  const base = `/admin/products/${product.id}/colors`;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem('');
    void submit(formValues(event.currentTarget), async (body) => {
      const { data } = await api<AdminProduct>(editing ? `${base}/${editing.id}` : base, {
        method: editing ? 'PATCH' : 'POST',
        body,
      });
      onChange(data);
      setEditing(null);
      setFormKey((k) => k + 1); // empties the form
    });
  }

  function remove(color: ProductColor) {
    if (!window.confirm(`Delete the colour ${color.name}?`)) return;
    setProblem('');
    api<AdminProduct>(`${base}/${color.id}`, { method: 'DELETE' }).then(
      (res) => onChange(res.data),
      (err: Error) => setProblem(err.message),
    );
  }

  return (
    <section className={section}>
      <h2 className="text-lg font-semibold">Colours (optional)</h2>
      {product.colors.map((c) => (
        <div key={c.id} className={`${card} flex items-center gap-3`}>
          <span
            className="h-4 w-4 rounded-full border border-black/20"
            style={{ background: c.hexCode ?? 'transparent' }}
          />
          <span className="mr-auto">{c.name}</span>
          <Button variant="secondary" onClick={() => setEditing(c)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => remove(c)}>
            Delete
          </Button>
        </div>
      ))}
      <form
        key={`${editing?.id ?? 'new'}-${formKey}`}
        onSubmit={onSubmit}
        className="flex flex-wrap items-end gap-3"
        noValidate
      >
        <Field
          label="Colour name"
          name="name"
          defaultValue={editing?.name}
          errors={fieldErrors.name}
        />
        <Field
          label="Swatch (e.g. #1F2A44)"
          name="hexCode"
          defaultValue={editing?.hexCode ?? ''}
          errors={fieldErrors.hexCode}
        />
        <Button disabled={pending}>{editing ? 'Save colour' : 'Add colour'}</Button>
        {editing && (
          <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
            Cancel
          </Button>
        )}
      </form>
      {(error || problem) && <Alert>{error?.message ?? problem}</Alert>}
    </section>
  );
}
