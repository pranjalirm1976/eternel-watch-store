import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { SearchFilters } from '@/components/catalog/SearchFilters';
import { SmoothScrollProvider } from '@/components/providers/SmoothScrollProvider';
import { ScrollStory } from '@/components/story/ScrollStory';
import { Loader } from '@/components/ui/Loader';
import { getCollections, getFilters, getHomeSlides, getProducts } from '@/lib/catalog';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

export const metadata: Metadata = {
  description:
    'Take the ÉTERNEL Chronograph X apart as you scroll, then browse chronographs, dress, dive and skeleton watches.',
};

async function Shop() {
  const [slides, collections, filters] = await Promise.all([
    getHomeSlides(),
    getCollections(),
    getFilters({}),
  ]);
  // Until Admin ticks "Show on homepage" on a category, show the newest watches.
  const sections = slides.length
    ? slides.map((s) => ({
        title: s.category.name,
        href: `/products?category=${s.category.slug}`,
        products: s.products,
      }))
    : [
        {
          title: 'New arrivals',
          href: '/products',
          products: (await getProducts({ limit: '8' })).data,
        },
      ];
  return (
    <>
      <details className="group border-y border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm text-warm-white/85 hover:text-champagne">
          Search and filter
          <span aria-hidden="true" className="text-lg leading-none group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="pb-6">
          <SearchFilters chosen={{}} filters={filters} />
        </div>
      </details>
      {sections.map((s) => (
        <section key={s.href} className="flex flex-col gap-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-3xl">{s.title}</h2>
            <Link
              href={s.href}
              aria-label={`See all: ${s.title}`}
              className="shrink-0 text-sm text-mute transition-colors hover:text-champagne"
            >
              See all
            </Link>
          </div>
          <ProductGrid products={s.products} />
        </section>
      ))}
      {collections.length > 0 && (
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Collections">
          {collections.map((c) => (
            <Link
              key={c.id}
              href={`/products?collection=${c.slug}`}
              className="underline underline-offset-4"
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}

/**
 * The 3D scroll story, then the shop. The story starts at the very top of the page, behind the
 * demo line and the navbar, so its stage fills the screen.
 */
export default function HomePage() {
  return (
    <SmoothScrollProvider>
      <main className="-mt-[calc(4rem+1px+var(--notice))] flex flex-1 flex-col">
        <Loader />
        <ScrollStory />
        <section
          id="shop"
          aria-labelledby="shop-title"
          className="relative scroll-mt-16 bg-linear-to-b from-ink to-ink-black to-40%"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-5 py-20 md:py-28">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <h2 id="shop-title" className="text-[clamp(40px,5vw,64px)] leading-none">
                The watches
              </h2>
              <Link href="/products" className="text-sm underline underline-offset-4">
                See all watches
              </Link>
            </div>
            <Suspense fallback={<p className="min-h-[60vh]">Loading watches…</p>}>
              <Shop />
            </Suspense>
          </div>
        </section>
      </main>
    </SmoothScrollProvider>
  );
}
