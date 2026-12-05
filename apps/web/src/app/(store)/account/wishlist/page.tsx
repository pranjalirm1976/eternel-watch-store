'use client';

import Link from 'next/link';
import type { ProductCard } from '@shop/shared';
import { useLoad } from '@/components/admin/use-load';
import { Price } from '@/components/catalog/Price';
import { ProductImg } from '@/components/catalog/ProductImg';
import { Alert, Button, Page } from '@/components/ui/form';
import { api } from '@/lib/api-client';

export default function WishlistPage() {
  const { data, problem, showError, reload } = useLoad<ProductCard[]>('/me/wishlist');

  const remove = (id: string) =>
    api(`/me/wishlist/${id}`, { method: 'DELETE' }).then(reload, showError);

  return (
    <Page title="My wishlist">
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && (
        <p className="text-sm opacity-70">
          Nothing saved yet.{' '}
          <Link href="/products" className="underline">
            Browse products
          </Link>
        </p>
      )}
      {data?.map((p) => (
        <article
          key={p.id}
          className="flex items-center gap-4 rounded-lg border border-black/10 p-3 text-sm dark:border-white/15"
        >
          <div className="w-16">
            <ProductImg src={p.imageUrl} alt="" />
          </div>
          <Link href={`/products/${p.slug}`} className="mr-auto flex flex-col">
            <span className="font-medium">{p.title}</span>
            {p.pricePaise !== null && (
              <Price paise={p.pricePaise} compareAt={p.compareAtPricePaise} />
            )}
            {!p.inStock && <span className="text-red-600">Sold out</span>}
          </Link>
          <Button variant="secondary" onClick={() => void remove(p.id)}>
            Remove
          </Button>
        </article>
      ))}
    </Page>
  );
}
