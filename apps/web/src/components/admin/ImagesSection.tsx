'use client';

import { useState, type FormEvent } from 'react';
import {
  imageSchema,
  type AdminProduct,
  type ProductImage,
  type UploadSignature,
} from '@shop/shared';
import { ProductImg } from '@/components/catalog/ProductImg';
import { Alert, Button, Field, Select } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import type { SectionProps } from './ColorsSection';
import { section } from './use-load';

/** Sends the file straight to Cloudinary using a one-time signature from our API. */
async function upload(file: File) {
  const { data } = await api<UploadSignature>('/admin/uploads/signature', { method: 'POST' });
  const form = new FormData();
  for (const [key, value] of Object.entries(data.fields)) form.set(key, value);
  form.set('file', file);
  const res = await fetch(data.uploadUrl, { method: 'POST', body: form });
  if (!res.ok) throw new Error('The upload failed. Try a JPG or PNG under 10 MB.');
  const saved = (await res.json()) as {
    secure_url: string;
    public_id: string;
    width: number;
    height: number;
  };
  return {
    url: saved.secure_url,
    publicId: saved.public_id,
    width: saved.width,
    height: saved.height,
  };
}

export function ImagesSection({ product, onChange }: SectionProps) {
  const { submit, pending, error, fieldErrors } = useSubmit(imageSchema);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [colorId, setColorId] = useState('');

  const add = (body: object) =>
    api<AdminProduct>(`/admin/products/${product.id}/images`, { method: 'POST', body }).then(
      (res) => onChange(res.data),
    );

  function change(request: Promise<{ data: AdminProduct }>) {
    setProblem('');
    request.then(
      (res) => onChange(res.data),
      (err: Error) => setProblem(err.message),
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setProblem('');
    void submit({ ...formValues(form), colorId }, async (body) => {
      await add(body);
      form.reset();
    });
  }

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setProblem('');
    try {
      await add({ ...(await upload(file)), colorId });
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setBusy(false);
      input.value = '';
    }
  }

  const makeFirst = (image: ProductImage) => {
    const lowest = Math.min(...product.images.map((i) => i.position));
    // Positions can't be negative, so push the others back when the front is at 0.
    const others = product.images.filter((i) => i.id !== image.id);
    setProblem('');
    const move = (i: ProductImage, position: number) =>
      api<AdminProduct>(`/admin/images/${i.id}`, {
        method: 'PATCH',
        body: { alt: i.alt, colorId: i.colorId, position },
      });
    change(
      (async () => {
        if (lowest === 0) {
          for (const [n, other] of others.entries()) await move(other, n + 1);
        }
        return move(image, 0);
      })(),
    );
  };

  return (
    <section className={section}>
      <h2 className="text-lg font-semibold">Photos</h2>
      <ul className="grid grid-cols-3 gap-3">
        {product.images.map((image, n) => (
          <li key={image.id} className="flex flex-col gap-1 text-sm">
            <ProductImg src={image.url} alt={image.alt ?? product.title} />
            <span className="opacity-70">
              {product.colors.find((c) => c.id === image.colorId)?.name ?? 'All colours'}
              {n === 0 && ' · cover'}
            </span>
            {n > 0 && (
              <Button variant="secondary" onClick={() => makeFirst(image)}>
                Make cover
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                if (window.confirm('Delete this photo?')) {
                  change(api<AdminProduct>(`/admin/images/${image.id}`, { method: 'DELETE' }));
                }
              }}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>

      {product.colors.length > 0 && (
        <Select
          label="New photos are for"
          name="photoColor"
          value={colorId}
          onChange={(e) => setColorId(e.target.value)}
        >
          <option value="">All colours</option>
          {product.colors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Upload a file (needs Cloudinary set up)</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={busy}
          onChange={(e) => void onFile(e.target)}
        />
      </label>
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <Field label="…or paste an image link (https://)" name="url" errors={fieldErrors.url} />
        <Button disabled={pending || busy}>Add link</Button>
      </form>
      {busy && <p className="text-sm">Uploading…</p>}
      {(error || problem) && <Alert>{error?.message ?? problem}</Alert>}
    </section>
  );
}
