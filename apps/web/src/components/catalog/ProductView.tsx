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
  `flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm ${
    selected ? 'border-foreground font-semibold' : 'border-black/20 dark:border-white/25'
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
    <div className="grid gap-8 md:grid-cols-2">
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
                  className="w-16 cursor-pointer rounded-lg aria-pressed:outline-2"
                  onClick={() => setImageId(i.id)}
                >
                  <ProductImg src={i.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-4">
        {product.brand && <p className="text-xs uppercase opacity-60">{product.brand}</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{product.title}</h1>
        {product.reviewCount > 0 && <Stars value={product.ratingAvg} count={product.reviewCount} />}
        {variant && (
          <div>
            <Price paise={variant.pricePaise} compareAt={variant.compareAtPricePaise} />
            <p className="text-xs opacity-60">+ {product.gstRate}% GST at checkout</p>
          </div>
        )}

        {product.colors.length > 0 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-medium">Dial colour</legend>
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
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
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
            <legend className="mb-2 text-sm font-medium">Case size</legend>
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

        <p className={`text-sm ${variant?.inStock ? 'text-green-600' : 'text-red-600'}`}>
          {variant?.inStock ? 'In stock' : 'Sold out'}
        </p>
        {variant && <AddToCart key={variant.id} variantId={variant.id} inStock={variant.inStock} />}
        <WishlistButton productId={product.id} slug={product.slug} />
        <p className="text-sm whitespace-pre-line">{product.description}</p>
        <WatchSpecs product={product} caseSize={variant?.size ?? null} />
      </div>
    </div>
  );
}
