'use client';

import { useState, type FormEvent } from 'react';
import { modelSchema, type AdminProduct, type UploadSignature } from '@shop/shared';
import { Alert, Button, Field } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import type { SectionProps } from './ColorsSection';
import { section } from './use-load';

const MAX_MB = 15;

/** Sends the .glb straight to Cloudinary using a one-time signature from our API. */
async function upload(file: File) {
  if (!file.name.toLowerCase().endsWith('.glb')) throw new Error('Choose a .glb file');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`The file must be under ${MAX_MB} MB`);
  const { data } = await api<UploadSignature>('/admin/uploads/model-signature', {
    method: 'POST',
  });
  const form = new FormData();
  for (const [key, value] of Object.entries(data.fields)) form.set(key, value);
  form.set('file', file);
  const res = await fetch(data.uploadUrl, { method: 'POST', body: form });
  if (!res.ok) throw new Error('The upload failed. Check the file and try again.');
  return ((await res.json()) as { secure_url: string }).secure_url;
}

/** The 3D model shown in the storefront viewer. Without one, the viewer shows photos. */
export function ModelSection({ product, onChange }: SectionProps) {
  const { submit, pending, error, fieldErrors } = useSubmit(modelSchema);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const save = async (url: string | null) => {
    const { data } = await api<AdminProduct>(`/admin/products/${product.id}/model`, {
      method: 'PATCH',
      body: { url },
    });
    onChange(data);
  };

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setProblem('');
    void submit({ url: String(formValues(form).url ?? '').trim() }, async (body) => {
      await save(body.url);
      form.reset();
    });
  }

  async function onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setProblem('');
    try {
      await save(await upload(file));
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setBusy(false);
      input.value = '';
    }
  }

  function remove() {
    if (!window.confirm('Remove the 3D model? The storefront will show photos instead.')) return;
    setProblem('');
    save(null).catch((err: Error) => setProblem(err.message));
  }

  return (
    <section className={section}>
      <h2 className="text-lg font-semibold">3D model</h2>
      {product.modelUrl ? (
        <div className="flex flex-col gap-2 text-sm">
          <a
            href={product.modelUrl}
            className="break-all underline"
            target="_blank"
            rel="noreferrer"
          >
            {product.modelUrl}
          </a>
          <Button variant="secondary" onClick={remove}>
            Remove model
          </Button>
        </div>
      ) : (
        <p className="text-sm text-red-600">
          Missing 3D model. The storefront shows this product&apos;s photos instead.
        </p>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Upload a .glb file, up to {MAX_MB} MB (needs Cloudinary set up)
        </span>
        <input
          type="file"
          accept=".glb,model/gltf-binary"
          disabled={busy}
          onChange={(e) => void onFile(e.target)}
        />
      </label>
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
        <Field
          label="…or paste a link to a .glb file (https://)"
          name="url"
          errors={fieldErrors.url}
        />
        <Button disabled={pending || busy}>Save link</Button>
      </form>
      {busy && <p className="text-sm">Uploading…</p>}
      {(error || problem) && <Alert>{error?.message ?? problem}</Alert>}
    </section>
  );
}
