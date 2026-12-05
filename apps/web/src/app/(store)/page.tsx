import Link from 'next/link';
import { Suspense } from 'react';
import type { HomeSlide } from '@shop/shared';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { Hero } from '@/components/store/home/Hero';
import { getCategories, getCollections, getHomeSlides, getProducts } from '@/lib/catalog';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

const chip =
  'border border-line-strong px-3 py-1.5 text-sm text-warm-white/85 transition-colors hover:border-gold hover:text-champagne';

async function Shop() {
  const [slides, categories, collections, latest] = await Promise.all([
    getHomeSlides(),
    getCategories(),
    getCollections(),
    getProducts({ limit: '10' }),
  ]);
  // Until Admin ticks "Show on homepage" on a category, the rack shows the newest pieces.
  const hero: HomeSlide[] = slides.length
    ? slides
    : [{ category: { name: 'New arrivals', slug: 'new' }, products: latest.data }];
  return (
    <>
      <Hero slides={hero} />
      <div id="more" className="flex scroll-mt-20 flex-col gap-8 pt-6">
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
          <h2 className="text-3xl">New arrivals</h2>
          <ProductGrid products={latest.data} />
          <Link href="/products" className="text-sm underline underline-offset-4">
            See all products
          </Link>
        </section>
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <main className="flex w-full flex-1 flex-col pb-10">
      <Suspense fallback={<div className="-mt-16 h-[max(620px,100svh)]" aria-hidden="true" />}>
        <Shop />
      </Suspense>
    </main>
  );
}
