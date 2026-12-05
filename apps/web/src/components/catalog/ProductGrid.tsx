import Link from 'next/link';
import type { ProductCard } from '@shop/shared';
import { Price } from './Price';
import { ProductImg } from './ProductImg';
import { Stars } from './Stars';

export function ProductGrid({ products }: { products: ProductCard[] }) {
  if (products.length === 0) return <p className="text-sm opacity-70">No products here yet.</p>;
  return (
    <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/products/${p.slug}`} className="flex flex-col gap-1">
            <ProductImg src={p.imageUrl} alt={p.title} />
            {p.brand && <span className="text-xs uppercase opacity-60">{p.brand}</span>}
            <span className="text-sm">{p.title}</span>
            {p.pricePaise !== null && (
              <Price paise={p.pricePaise} compareAt={p.compareAtPricePaise} />
            )}
            {p.reviewCount > 0 && <Stars value={p.ratingAvg} count={p.reviewCount} />}
            {!p.inStock && <span className="text-xs text-red-600">Sold out</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
