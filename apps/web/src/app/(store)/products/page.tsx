import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { getCategories, getCollections, getProducts } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Products' };

type Query = PageProps<'/products'>['searchParams'];

const text = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

async function Listing({ searchParams }: { searchParams: Query }) {
  const query = await searchParams;
  const category = text(query.category);
  const collection = text(query.collection);
  const [{ data, meta }, categories, collections] = await Promise.all([
    getProducts({ category, collection, page: text(query.page) }),
    getCategories(),
    getCollections(),
  ]);

  const current = categories.find((c) => c.slug === category);
  const title =
    current?.name ?? collections.find((c) => c.slug === collection)?.name ?? 'All products';
  const children = categories.filter((c) => c.parentId === (current?.id ?? null));

  const pageLink = (page: number) => {
    const params = new URLSearchParams({ page: String(page) });
    if (category) params.set('category', category);
    if (collection) params.set('collection', collection);
    return `/products?${params}`;
  };

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {!collection && children.length > 0 && (
        <nav className="flex flex-wrap gap-4 text-sm underline underline-offset-4">
          {children.map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}
      <ProductGrid products={data} />
      {meta && meta.totalPages > 1 && (
        <nav className="flex items-center gap-4 text-sm" aria-label="Pages">
          {meta.page > 1 && <Link href={pageLink(meta.page - 1)}>← Previous</Link>}
          <span className="opacity-70">
            Page {meta.page} of {meta.totalPages}
          </span>
          {meta.page < meta.totalPages && <Link href={pageLink(meta.page + 1)}>Next →</Link>}
        </nav>
      )}
    </>
  );
}

export default function ProductsPage({ searchParams }: PageProps<'/products'>) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 py-10">
      <Suspense fallback={<p>Loading products…</p>}>
        <Listing searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
