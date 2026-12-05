import Link from 'next/link';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { getCategories, getCollections, getProducts } from '@/lib/catalog';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

const chip = 'rounded-md border border-black/20 px-3 py-1.5 text-sm dark:border-white/25';

async function Shop() {
  const [categories, collections, featured, latest] = await Promise.all([
    getCategories(),
    getCollections(),
    getProducts({ featured: 'true', limit: '4' }),
    getProducts({ limit: '8' }),
  ]);
  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Browse">
        {categories
          .filter((c) => !c.parentId)
          .map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`} className={chip}>
              {c.name}
            </Link>
          ))}
        {collections.map((c) => (
          <Link key={c.id} href={`/products?collection=${c.slug}`} className={chip}>
            {c.name}
          </Link>
        ))}
      </nav>
      {featured.data.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Featured</h2>
          <ProductGrid products={featured.data} />
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">New arrivals</h2>
        <ProductGrid products={latest.data} />
        <Link href="/products" className="text-sm underline underline-offset-4">
          See all products
        </Link>
      </section>
    </>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Storefront</h1>
      <Suspense fallback={<p>Loading products…</p>}>
        <Shop />
      </Suspense>
    </main>
  );
}
