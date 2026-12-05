import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProductView } from '@/components/catalog/ProductView';
import { Reviews } from '@/components/catalog/Reviews';
import { getProduct } from '@/lib/catalog';

type Props = PageProps<'/products/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return { title: product.title, description: product.description.slice(0, 160) };
}

async function Details({ params }: Pick<Props, 'params'>) {
  const product = await getProduct((await params).slug);
  return (
    <>
      <Link
        href={`/products?category=${product.category.slug}`}
        className="text-sm underline underline-offset-4"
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-6 py-10">
      <Suspense fallback={<p>Loading…</p>}>
        <Details params={params} />
      </Suspense>
    </main>
  );
}
