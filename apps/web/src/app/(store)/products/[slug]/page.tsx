import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProductView } from '@/components/catalog/ProductView';
import { Reviews } from '@/components/catalog/Reviews';
import { getProduct } from '@/lib/catalog';
import { productJsonLd } from '@/lib/structured-data';

type Props = PageProps<'/products/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  const description = product.description.replace(/\s+/g, ' ').slice(0, 160);
  const image = product.images[0]?.url;
  return {
    title: product.title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.title,
      description,
      url: `/products/${product.slug}`,
      ...(image ? { images: [{ url: image, alt: product.title }] } : {}),
    },
  };
}

async function Details({ params }: Pick<Props, 'params'>) {
  const product = await getProduct((await params).slug);
  return (
    <>
      <script
        type="application/ld+json"
        // Built from our own catalog data; "<" is escaped so it can't close the script tag.
        dangerouslySetInnerHTML={{ __html: productJsonLd(product) }}
      />
      <Link
        href={`/products?category=${product.category.slug}`}
        className="self-start text-[13px] text-mist transition-colors hover:text-gold"
      >
        ← {product.category.name}
      </Link>
      <ProductView key={product.id} product={product} />
      <Reviews key={`reviews-${product.id}`} productId={product.id} slug={product.slug} />
    </>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <main className="page gap-8">
      <Suspense fallback={<p>Loading…</p>}>
        <Details params={params} />
      </Suspense>
    </main>
  );
}
