'use client';

import { useState } from 'react';
import type { ProductDetail } from '@shop/shared';
import { AddToCart } from '@/components/cart/AddToCart';
import { ProductViewer } from '@/components/viewer/ProductViewer';
import { FLAGSHIP_SLUG } from '@/config/store';
import { Price } from './Price';
import { ProductImg } from './ProductImg';
import { Stars } from './Stars';
import { WatchSpecs } from './WatchSpecs';
import { WishlistButton } from './WishlistButton';

const pill = (selected: boolean) =>
  `flex cursor-pointer items-center min-h-11 gap-2.5 border px-4 py-2 text-sm transition-colors ${
    selected ? 'border-gold text-ivory' : 'border-line-strong text-mist hover:border-ivory/40'
  }`;

/** Photos (or the 3D watch, for the flagship), the dial colour and case size pickers, and the specifications. */
export function ProductView({ product }: { product: ProductDetail }) {
  const first = product.variants.find((v) => v.inStock) ?? product.variants[0];
  const [variantId, setVariantId] = useState(first?.id);
  const [imageId, setImageId] = useState<string | null>(null);
  const variant = product.variants.find((v) => v.id === variantId) ?? first;

  const images = product.images.filter((i) => !i.colorId || i.colorId === variant?.colorId);
  const image = images.find((i) => i.id === imageId) ?? images[0];
  const sizes = product.variants.filter((v) => v.colorId === variant?.colorId && v.size);

  function chooseColor(colorId: string) {
    const options = product.variants.filter((v) => v.colorId === colorId);
    const next =
      options.find((v) => v.size === variant?.size && v.inStock) ??
      options.find((v) => v.inStock) ??
      options[0];
    setVariantId(next?.id);
    setImageId(null);
  }

  return (
    <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
      {product.slug === FLAGSHIP_SLUG ? (
        <ProductViewer title={product.title} />
      ) : (
        <div className="flex flex-col gap-3">
          <ProductImg src={image?.url ?? null} alt={image?.alt ?? product.title} />
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((i, n) => (
                <button
                  key={i.id}
                  type="button"
                  aria-label={`Photo ${n + 1}`}
                  aria-pressed={i.id === image?.id}
                  className="w-20 cursor-pointer border border-line transition-colors hover:border-ivory/40 aria-pressed:border-gold"
                  onClick={() => setImageId(i.id)}
                >
                  <ProductImg src={i.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-7 md:pt-4">
        <div>
          {product.brand && <p className="kicker mb-4">{product.brand}</p>}
          <h1>{product.title}</h1>
        </div>
        {product.reviewCount > 0 && <Stars value={product.ratingAvg} count={product.reviewCount} />}
        {variant && (
          <div className="text-xl">
            <Price paise={variant.pricePaise} compareAt={variant.compareAtPricePaise} />
            <p className="mt-1 text-[13px] text-mist">+ {product.gstRate}% GST at checkout</p>
          </div>
        )}

        {product.colors.length > 0 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-3 text-[13px] text-mist">Dial colour</legend>
            {product.colors.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === variant?.colorId}
                className={pill(c.id === variant?.colorId)}
                onClick={() => chooseColor(c.id)}
              >
                {c.hexCode && (
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-line-strong"
                    style={{ background: c.hexCode }}
                  />
                )}
                {c.name}
              </button>
            ))}
          </fieldset>
        )}

        {sizes.length > 0 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-3 text-[13px] text-mist">Case size</legend>
            {sizes.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === variant?.id}
                className={`${pill(v.id === variant?.id)} ${v.inStock ? '' : 'line-through opacity-50'}`}
                onClick={() => setVariantId(v.id)}
              >
                {v.size}
              </button>
            ))}
          </fieldset>
        )}

        <div className="flex flex-col gap-4">
          <p className={`text-[13px] ${variant?.inStock ? 'text-success' : 'text-error'}`}>
            {variant?.inStock ? 'In stock' : 'Sold out'}
          </p>
          {variant && (
            <AddToCart key={variant.id} variantId={variant.id} inStock={variant.inStock} />
          )}
          <WishlistButton productId={product.id} slug={product.slug} />
        </div>
        <p className="max-w-prose text-[15px] leading-relaxed whitespace-pre-line text-ivory/80">
          {product.description}
        </p>
        <WatchSpecs product={product} caseSize={variant?.size ?? null} />
      </div>
    </div>
  );
}
