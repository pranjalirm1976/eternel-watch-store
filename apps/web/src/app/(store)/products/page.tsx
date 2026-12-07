import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  CASE_MATERIALS,
  MOVEMENTS,
  PRODUCT_SORTS,
  rupeesToPaise,
  STRAP_MATERIALS,
  WATER_RESISTANCE_STEPS,
} from '@shop/shared';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { SearchFilters, type Chosen } from '@/components/catalog/SearchFilters';
import { getCategories, getCollections, getFilters, getProducts } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Watches' };

type Query = PageProps<'/products'>['searchParams'];

/** Anyone can type anything into the address bar, so clean each value before using it. */
function read(query: Awaited<Query>): Chosen & { page?: string } {
  const text = (key: string, max = 80) => {
    const value = query[key];
    return typeof value === 'string' ? value.trim().slice(0, max) || undefined : undefined;
  };
  const number = (key: string) => {
    const value = text(key, 7);
    return value && /^\d+$/.test(value) ? value : undefined;
  };
  const oneOf = <T extends string | number>(key: string, values: readonly T[]) =>
    values.find((v) => String(v) === text(key));
  return {
    q: text('q'),
    category: text('category', 120),
    collection: text('collection', 120),
    brand: text('brand'),
    size: text('size', 20),
    color: text('color', 40),
    movement: oneOf('movement', MOVEMENTS),
    caseMaterial: oneOf('caseMaterial', CASE_MATERIALS),
    strapMaterial: oneOf('strapMaterial', STRAP_MATERIALS),
    water: oneOf('water', WATER_RESISTANCE_STEPS)?.toString(),
    min: number('min'),
    max: number('max'),
    inStock: text('inStock') === 'true' ? 'true' : undefined,
    sort: oneOf('sort', PRODUCT_SORTS),
    page: number('page') === '0' ? undefined : number('page'),
  };
}

async function Listing({ searchParams }: { searchParams: Query }) {
  const { page, ...chosen } = read(await searchParams);
  const { min, max, ...rest } = chosen;
  const paise = (rupees?: string) => (rupees ? String(rupeesToPaise(rupees)) : undefined);
  const scope = { q: chosen.q, category: chosen.category, collection: chosen.collection };

  const [{ data, meta }, filters, categories, collections] = await Promise.all([
    getProducts({ ...rest, minPrice: paise(min), maxPrice: paise(max), page }),
    getFilters(scope),
    getCategories(),
    getCollections(),
  ]);

  const current = categories.find((c) => c.slug === chosen.category);
  const heading =
    current?.name ?? collections.find((c) => c.slug === chosen.collection)?.name ?? 'All watches';
  const title = chosen.q ? `Results for “${chosen.q}”` : heading;
  const children = categories.filter((c) => c.parentId === (current?.id ?? null));

  const pageLink = (n: number) => {
    const params = new URLSearchParams({ page: String(n) });
    for (const [key, value] of Object.entries(chosen)) if (value) params.set(key, value);
    return `/products?${params}`;
  };

  return (
    <>
      <div>
        <p className="kicker mb-4">The collection</p>
        <h1>{title}</h1>
      </div>
      {!chosen.collection && children.length > 0 && (
        <nav className="flex flex-wrap gap-x-7 gap-y-3 text-sm">
          {children.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className="text-mist transition-colors hover:text-gold"
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}
      {/* The key resets the inputs when the address changes. */}
      <SearchFilters key={JSON.stringify(chosen)} chosen={chosen} filters={filters} />
      <p className="text-sm text-mist">
        {meta?.total ?? 0} {meta?.total === 1 ? 'watch' : 'watches'}
      </p>
      <ProductGrid products={data} />
      {meta && meta.totalPages > 1 && (
        <nav className="flex items-center gap-4 text-sm" aria-label="Pages">
          {meta.page > 1 && <Link href={pageLink(meta.page - 1)}>← Previous</Link>}
          <span className="text-mist">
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
    <main className="page gap-8">
      <Suspense fallback={<p>Loading watches…</p>}>
        <Listing searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
