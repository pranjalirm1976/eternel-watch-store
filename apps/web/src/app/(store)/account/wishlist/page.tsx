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
        <p className="text-sm text-mist">
          Nothing saved yet.{' '}
          <Link href="/products" className="underline">
            Browse products
          </Link>
        </p>
      )}
      {data?.map((p) => (
        <article
          key={p.id}
          className="flex items-center gap-5 border border-line bg-ink-raised p-4 text-sm"
        >
          <div className="w-20 shrink-0">
            <ProductImg src={p.imageUrl} alt="" />
          </div>
          <Link href={`/products/${p.slug}`} className="mr-auto flex flex-col">
            <span className="font-display text-lg text-ivory">{p.title}</span>
            {p.pricePaise !== null && (
              <Price paise={p.pricePaise} compareAt={p.compareAtPricePaise} />
            )}
            {!p.inStock && <span className="text-error">Sold out</span>}
          </Link>
          <Button variant="secondary" onClick={() => void remove(p.id)}>
            Remove
          </Button>
        </article>
      ))}
    </Page>
  );
}
