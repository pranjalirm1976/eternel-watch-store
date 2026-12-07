import Link from 'next/link';
import type { ProductCard } from '@shop/shared';
import { Price } from './Price';
import { ProductImg } from './ProductImg';
import { Stars } from './Stars';

export function ProductGrid({ products }: { products: ProductCard[] }) {
  if (products.length === 0) return <p className="text-sm text-mist">No watches match.</p>;
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-14 lg:grid-cols-3">
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/products/${p.slug}`} className="group flex flex-col gap-1.5">
            <div className="mb-3 border border-line transition-colors duration-500 group-hover:border-gold/60">
              <ProductImg src={p.imageUrl} hoverSrc={p.secondImageUrl} alt={p.title} />
            </div>
            {p.brand && (
              <span className="text-[11px] tracking-[0.2em] text-mist uppercase">{p.brand}</span>
            )}
            <span className="font-display text-lg leading-tight text-ivory transition-colors group-hover:text-gold md:text-[1.375rem]">
              {p.title}
            </span>
            {p.movement && <span className="text-[13px] text-mist">{p.movement}</span>}
            {p.pricePaise !== null && (
              <Price paise={p.pricePaise} compareAt={p.compareAtPricePaise} />
            )}
            {p.reviewCount > 0 && <Stars value={p.ratingAvg} count={p.reviewCount} />}
            {!p.inStock && <span className="text-[13px] text-error">Sold out</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
