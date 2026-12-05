import Link from 'next/link';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { HangingRail } from '@/components/rail/HangingRail';
import { getCategories, getCollections, getProducts } from '@/lib/catalog';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

const chip = 'rounded-md border border-black/20 px-3 py-1.5 text-sm dark:border-white/25';

async function Shop() {
  const [categories, collections, featured, latest] = await Promise.all([
    getCategories(),
    getCollections(),
    getProducts({ featured: 'true', limit: '10' }),
    getProducts({ limit: '10' }),
  ]);
  // The rail shows featured pieces first, topped up with the newest ones.
  const rail = [...new Map([...featured.data, ...latest.data].map((p) => [p.id, p])).values()];
  return (
    <>
      {rail.length > 0 ? (
        <HangingRail products={rail.slice(0, 10)} />
      ) : (
        <h1 className="px-6 pt-10 text-center text-3xl font-semibold">Storefront</h1>
      )}
      <nav className="mx-auto flex w-full max-w-4xl flex-wrap gap-2 px-6" aria-label="Browse">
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
      <section className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-6">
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
    <main className="flex w-full flex-1 flex-col gap-8 pb-10">
      <Suspense fallback={<p className="px-6">Loading products…</p>}>
        <Shop />
      </Suspense>
    </main>
  );
}
