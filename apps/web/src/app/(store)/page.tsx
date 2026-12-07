import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { ArrowRightIcon } from '@/components/store/icons';
import { getCollections, getHomeSlides, getProducts } from '@/lib/catalog';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

/** A photo hero. The scroll-driven 3D watch takes this place in the next step. */
function Hero() {
  return (
    <section className="relative -mt-16 flex min-h-[min(88svh,820px)] items-end overflow-hidden md:items-center">
      <Image
        src="/watches/hero.webp"
        alt="A black chronograph on a tan leather strap, lying on weathered wood"
        fill
        preload
        sizes="100vw"
        className="object-cover object-[30%_50%]"
      />
      <div className="absolute inset-0 bg-linear-to-t from-ink-black via-ink-black/55 to-ink-black/20 md:bg-linear-to-l md:via-ink-black/70 md:to-transparent" />
      <div className="relative mx-auto flex w-full max-w-[1440px] px-5 pt-72 pb-14 md:justify-end md:px-14 md:py-24">
        <div className="flex max-w-md flex-col items-start gap-5">
          <h1 className="text-[clamp(44px,6vw,84px)] leading-none">Timeless horology.</h1>
          <p className="text-warm-white/85">
            Automatic chronographs, open-worked movements and quiet dress watches, made to be worn
            for decades.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-3 rounded-sm bg-gold px-6 py-3 text-sm font-medium text-ink-black transition-colors hover:bg-champagne"
          >
            Browse the watches <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}

async function Shop() {
  const [slides, collections] = await Promise.all([getHomeSlides(), getCollections()]);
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

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-5 py-16">
        <Suspense fallback={<p>Loading watches…</p>}>
          <Shop />
        </Suspense>
      </div>
    </main>
  );
}
