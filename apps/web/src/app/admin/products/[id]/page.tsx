'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { AdminProduct } from '@shop/shared';
import { ColorsSection } from '@/components/admin/ColorsSection';
import { ImagesSection } from '@/components/admin/ImagesSection';
import { ModelSection } from '@/components/admin/ModelSection';
import { ProductForm } from '@/components/admin/ProductForm';
import { AdminPage, section, useLoad } from '@/components/admin/use-load';
import { VariantsSection } from '@/components/admin/VariantsSection';
import { Alert, Button } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, setData, problem, showError } = useLoad<AdminProduct>(`/admin/products/${id}`);

  function remove() {
    if (!window.confirm('Delete this product and its variants and photos?')) return;
    api(`/admin/products/${id}`, { method: 'DELETE' }).then(
      () => router.push('/admin/products'),
      showError,
    );
  }

  return (
    <main className={AdminPage}>
      <Link href="/admin/products" className="text-sm underline underline-offset-4">
        ← Products
      </Link>
      {problem && <Alert>{problem}</Alert>}
      {!data && !problem && <p>Loading…</p>}
      {data && (
        <>
          <h1 className="text-2xl font-semibold">{data.title}</h1>
          {data.status === 'ACTIVE' && (
            <Link href={`/products/${data.slug}`} className="text-sm underline underline-offset-4">
              View in store
            </Link>
          )}
          <ProductForm key={data.id} product={data} onSaved={setData} />
          <ColorsSection product={data} onChange={setData} />
          <VariantsSection product={data} onChange={setData} />
          <ImagesSection product={data} onChange={setData} />
          <ModelSection product={data} onChange={setData} />
          <div className={section}>
            <Button variant="secondary" onClick={remove}>
              Delete product
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
