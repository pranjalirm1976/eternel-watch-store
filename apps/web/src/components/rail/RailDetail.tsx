'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { formatPaise, type ProductCard, type ProductDetail } from '@shop/shared';
import { useLoad } from '@/components/admin/use-load';
import { useCart } from '@/components/cart/CartProvider';
import { Alert } from '@/components/ui/form';
import { FrontGarment } from './Garment';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const FLIGHT_MS = 600;
const PANEL = 380;

/** Where the piece comes to rest: left of the panel on wide screens, above it on phones. */
function restingPlace(view: { width: number; height: number }): Box {
  const wide = view.width >= 768;
  const area = wide ? view.width - PANEL : view.width;
  const maxHeight = wide ? view.height - 150 : view.height * 0.4 - 60;
  const width = Math.min(340, area - 40, maxHeight / 1.15);
  const height = width * 1.15;
  return { left: (area - width) / 2, top: wide ? (view.height - height) / 2 : 56, width, height };
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

/** The close-up: the piece flies off the rail while the buying panel slides in. */
export function RailDetail({
  product,
  color,
  from,
  onClosed,
}: {
  product: ProductCard;
  color: string;
  from: Box;
  onClosed: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<'start' | 'open' | 'closing'>('start');
  const [view, setView] = useState(viewport);
  const [shown, setShown] = useState({ color, photo: product.imageUrl });
  const open = phase === 'open';
  const to = restingPlace(view);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal(); // traps keyboard focus and makes the page behind inactive
    document.body.style.overflow = 'hidden';
    const resize = () => setView(viewport());
    window.addEventListener('resize', resize);
    // Two frames: one to paint at the rail, the next to start the flight.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setPhase('open'));
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.body.style.overflow = '';
      element.close();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'closing') return;
    const timer = setTimeout(onClosed, FLIGHT_MS);
    return () => clearTimeout(timer);
  }, [phase, onClosed]);

  return (
    <dialog
      ref={dialog}
      aria-label={product.title}
      className="rail-motion fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground backdrop:bg-transparent"
      onCancel={(e) => {
        e.preventDefault();
        setPhase('closing');
      }}
    >
      <div
        className={`absolute inset-0 bg-background transition-opacity duration-500 ${open ? '' : 'opacity-0'}`}
      />
      <div
        className={`absolute w-px bg-neutral-400 transition-opacity duration-300 ${open ? 'delay-500' : 'opacity-0'}`}
        style={{ left: to.left + to.width / 2, top: 0, height: to.top + 6 }}
      />
      <div
        className="pointer-events-none absolute transition-all duration-[600ms] ease-[cubic-bezier(.6,0,.2,1)]"
        style={open ? to : from}
      >
        <div className={`h-full w-full ${open ? 'rail-sway' : ''}`}>
          <FrontGarment color={shown.color} photo={shown.photo} />
        </div>
      </div>

      <button
        type="button"
        aria-label="Close"
        className="absolute top-4 left-4 h-9 w-9 cursor-pointer rounded-full bg-foreground text-lg text-background"
        onClick={() => setPhase('closing')}
      >
        ×
      </button>

      <aside
        className={`absolute inset-x-0 bottom-0 h-[58%] overflow-y-auto border-t border-black/10 bg-background transition duration-400 md:inset-y-0 md:left-auto md:h-auto md:w-[380px] md:border-t-0 md:border-l ${
          open ? 'delay-300' : 'translate-x-8 opacity-0'
        }`}
      >
        <Buy product={product} fallbackColor={color} onShow={setShown} onLeave={onClosed} />
      </aside>
    </dialog>
  );
}

const choice = (selected: boolean) =>
  `cursor-pointer border px-2 py-2 text-xs transition-colors ${
    selected ? 'border-foreground bg-foreground text-background' : 'border-black/15'
  } disabled:cursor-default disabled:line-through disabled:opacity-40`;

function Buy({
  product,
  fallbackColor,
  onShow,
  onLeave,
}: {
  product: ProductCard;
  fallbackColor: string;
  onShow: (look: { color: string; photo: string | null }) => void;
  onLeave: () => void;
}) {
  const { data, problem } = useLoad<ProductDetail>(`/products/${product.slug}`);
  const { cart, add } = useCart();
  const [colorId, setColorId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState('');
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [message, setMessage] = useState('');

  const first = data?.variants.find((v) => v.inStock) ?? data?.variants[0];
  const color = colorId ?? first?.colorId ?? null;
  const options = data?.variants.filter((v) => v.colorId === color) ?? [];
  const sized = options.some((v) => v.size);
  // With sizes the customer must pick one; without, there is nothing to pick.
  const variant = sized ? options.find((v) => v.id === variantId) : options[0];
  const price = variant?.pricePaise ?? product.pricePaise;
  const soldOut = data !== null && !options.some((v) => v.inStock);

  function chooseColor(id: string, hex: string | null) {
    setColorId(id);
    setVariantId('');
    setAdded(false);
    setMessage('');
    onShow({
      color: hex ?? fallbackColor,
      photo: data?.images.find((i) => i.colorId === id)?.url ?? product.imageUrl,
    });
  }

  function addToCart() {
    if (!variant) return setMessage('Choose a size first');
    setBusy(true);
    setMessage('');
    add(variant.id, 1)
      .then(
        () => setAdded(true),
        (err: Error) => setMessage(err.message),
      )
      .finally(() => setBusy(false));
  }

  return (
    <div className="flex min-h-full flex-col text-sm">
      <div className="flex flex-1 flex-col gap-5 p-6">
        <div>
          {data && (
            <p className="text-[10px] tracking-widest uppercase opacity-60">{data.category.name}</p>
          )}
          <h2 className="text-2xl tracking-tight">{product.title}</h2>
          {price !== null && <p>{formatPaise(price)}</p>}
        </div>
        {problem && <Alert>{problem}</Alert>}
        {!data && !problem && <p className="opacity-60">Loading…</p>}
        {data && <p className="line-clamp-4 whitespace-pre-line opacity-60">{data.description}</p>}

        {data && data.colors.length > 0 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-[10px] tracking-widest opacity-60">COLOUR</legend>
            {data.colors.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === color}
                className={choice(c.id === color)}
                onClick={() => chooseColor(c.id, c.hexCode)}
              >
                {c.name}
              </button>
            ))}
          </fieldset>
        )}

        {sized && (
          <fieldset className="grid grid-cols-5 gap-1.5">
            <legend className="mb-2 text-[10px] tracking-widest opacity-60">SIZE</legend>
            {options.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={!v.inStock}
                aria-pressed={v.id === variant?.id}
                className={choice(v.id === variant?.id)}
                onClick={() => {
                  setVariantId(v.id);
                  setAdded(false);
                  setMessage('');
                }}
              >
                {v.size}
              </button>
            ))}
          </fieldset>
        )}

        <Link href={`/products/${product.slug}`} className="underline" onClick={onLeave}>
          Full details and reviews
        </Link>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-black/10 bg-background p-6">
        {price !== null && <p className="text-xs opacity-60">+ GST and shipping at checkout</p>}
        {message && <Alert>{message}</Alert>}
        <button
          type="button"
          disabled={!data || cart === null || busy || soldOut}
          className={`h-11 cursor-pointer font-medium transition-colors disabled:opacity-50 ${
            added ? 'bg-green-700 text-white' : 'bg-foreground text-background'
          }`}
          onClick={addToCart}
        >
          {soldOut ? 'Sold out' : added ? '✓ Added to cart' : 'Add to cart ⟶'}
        </button>
        <p role="status" className="sr-only">
          {added ? `${product.title} added to your cart` : ''}
        </p>
        {added && (
          <Link href="/cart" className="text-center underline" onClick={onLeave}>
            View cart
          </Link>
        )}
      </div>
    </div>
  );
}
