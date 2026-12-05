'use client';

import { useRef, useState, type PointerEvent } from 'react';
import type { ProductCard } from '@shop/shared';
import { FrontGarment, garmentColor, SideGarment } from './Garment';
import { RailDetail, type Box } from './RailDetail';

/** Space each hanging piece takes on the rail, and the size of one turned to face you. */
const SLOT = 74;
const FRONT = { width: 220, height: 253 };
const SPREAD = 66;

const arrow = 'cursor-pointer px-2 text-2xl leading-none';

/**
 * Clothes on a rail. Pointing at one turns it to face you while its neighbours make room;
 * clicking lifts it off the rail into a close-up.
 */
export function HangingRail({ products }: { products: ProductCard[] }) {
  const [active, setActive] = useState(-1);
  const [current, setCurrent] = useState(0);
  const [opened, setOpened] = useState<{ index: number; from: Box } | null>(null);
  const rack = useRef<HTMLUListElement>(null);

  function focus(index: number) {
    setActive(index);
    if (index >= 0) setCurrent(index);
  }

  function step(by: number) {
    const next = (current + by + products.length) % products.length;
    focus(next);
    rack.current?.children[next]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }

  // Worked out from the pointer's position, so neighbours sliding aside never causes flicker.
  function onPointerMove(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType === 'touch') return;
    const left = event.currentTarget.getBoundingClientRect().left;
    const index = Math.floor((event.clientX - left) / SLOT);
    const inside = index >= 0 && index < products.length;
    if (inside ? index !== active : active !== -1) focus(inside ? index : -1);
  }

  function open(index: number) {
    const slot = rack.current?.children[index]?.getBoundingClientRect();
    if (!slot) return;
    focus(index);
    setOpened({
      index,
      from: { left: slot.left + slot.width / 2 - FRONT.width / 2, top: slot.top, ...FRONT },
    });
  }

  return (
    <section
      className="rail-motion rail-paper flex flex-col gap-3 py-10"
      aria-label="Featured pieces"
    >
      <header className="mx-auto mb-6 w-full max-w-5xl px-6">
        <h1 className="text-4xl font-light tracking-tight sm:text-5xl">
          <span className="opacity-50">Straight off the rail,</span> far from plain.
        </h1>
        <p className="mt-2 text-sm opacity-60">Tap a piece to see it up close.</p>
      </header>
      <div className="relative">
        <div className="absolute inset-x-2 top-[7px] h-2 bg-linear-to-b from-neutral-200 via-neutral-400 to-neutral-600 shadow-md" />
        <div className="absolute top-0 left-1 h-6 w-3 rounded-sm bg-linear-to-r from-neutral-500 via-neutral-300 to-neutral-500" />
        <div className="absolute top-0 right-1 h-6 w-3 rounded-sm bg-linear-to-r from-neutral-500 via-neutral-300 to-neutral-500" />
        <div className="relative overflow-x-auto overflow-y-hidden px-6 pb-4 md:px-[120px]">
          <ul
            ref={rack}
            className="mx-auto flex w-max"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(-1)}
          >
            {products.map((p, i) => {
              const on = i === active;
              const color = garmentColor(p.colorHex, i);
              const shift = active < 0 || on ? 0 : i < active ? -SPREAD : SPREAD;
              return (
                <li
                  key={p.id}
                  className={`relative h-[260px] transition-[translate,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
                    on ? 'z-10' : ''
                  } ${opened?.index === i ? 'opacity-0' : ''}`}
                  style={{ width: SLOT, translate: `${shift}px 0` }}
                >
                  <div
                    className={`pointer-events-none absolute top-0 left-1/2 -ml-[50px] h-[270px] w-[100px] origin-top transition-[scale,opacity] [transition-duration:220ms,0ms] ${
                      on
                        ? 'scale-x-[.08] opacity-0 ease-in [transition-delay:0ms,180ms]'
                        : 'ease-out [transition-delay:180ms,180ms]'
                    }`}
                  >
                    <SideGarment color={color} />
                  </div>
                  <div
                    className={`pointer-events-none absolute top-0 left-1/2 origin-top transition-[scale,opacity] [transition-duration:220ms,0ms] ${
                      on
                        ? 'ease-out [transition-delay:180ms,180ms]'
                        : 'scale-x-[.08] opacity-0 ease-in [transition-delay:0ms,180ms]'
                    }`}
                    style={{ ...FRONT, marginLeft: -FRONT.width / 2 }}
                  >
                    <FrontGarment color={color} photo={p.imageUrl} />
                  </div>
                  <button
                    type="button"
                    className="absolute inset-0 cursor-pointer"
                    aria-label={`View ${p.title}`}
                    onFocus={() => focus(i)}
                    // A mouse click means the piece being shown; a keyboard press means this one.
                    onClick={(e) => open(e.detail > 0 && active >= 0 ? active : i)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-5xl items-start gap-3 px-6">
        <button
          type="button"
          className={arrow}
          aria-label="Previous piece"
          onClick={() => step(-1)}
        >
          ⟵
        </button>
        <ol className="flex flex-1 gap-1.5">
          {products.map((p, i) => (
            <li
              key={p.id}
              className={`min-w-0 basis-0 transition-[flex-grow] duration-300 ${i === current ? 'grow-[5]' : 'grow'}`}
            >
              <button
                type="button"
                aria-label={p.title}
                aria-current={i === current}
                className="w-full cursor-pointer truncate border-t border-black/10 pt-1.5 text-left text-[10px] opacity-60 aria-[current=true]:border-foreground aria-[current=true]:opacity-100"
                onClick={() => step(i - current)}
              >
                {String(i + 1).padStart(2, '0')}
                {i === current && <span className="ml-2">{p.title}</span>}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className={arrow} aria-label="Next piece" onClick={() => step(1)}>
          ⟶
        </button>
      </div>

      {opened && (
        <RailDetail
          key={products[opened.index]!.id}
          product={products[opened.index]!}
          color={garmentColor(products[opened.index]!.colorHex, opened.index)}
          from={opened.from}
          onClosed={() => {
            setOpened(null);
            setActive(-1);
          }}
        />
      )}
    </section>
  );
}
