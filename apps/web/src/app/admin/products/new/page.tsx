'use client';

import { useRouter } from 'next/navigation';
import { ProductForm } from '@/components/admin/ProductForm';
import { AdminPage } from '@/components/admin/use-load';

export default function NewProductPage() {
  const router = useRouter();
  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">New product</h1>
      <ProductForm product={null} onSaved={(p) => router.push(`/admin/products/${p.id}`)} />
    </main>
  );
}
