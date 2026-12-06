'use client';

// The homepage hero (DESIGN.md, "Homepage"): a showroom with one gold-lit rack. Each slide is a
// category chosen in Admin; its newest products hang on the rail.
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion';
import Link from 'next/link';
import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { HomeSlide } from '@shop/shared';
import { ArrowRightIcon } from '../icons';
import { HangingGarment, type Placement } from './HangingGarment';
import { Rack, RackReflection, RAIL, Room } from './Showroom';

/** A packed but readable rail: 3 or 4 garments. */
const MAX_ON_RAIL = 4;
const LIGHT_IN_S = 0.6;
const STEP_S = 0.08;
const calm = [0.2, 0.8, 0.2, 1] as const;

const isDrawing = (url: string) => /\.svg(\?|$)/i.test(url);

const noSubscribe = () => () => {};
const isTouchScreen = () => window.matchMedia('(pointer: coarse)').matches;

/** The biggest (back) garment's width, in drawing units. */
const BACK_WIDTH = 196;
/** The smallest (front) garment, as a share of the biggest. */
const FRONT_SHARE = 0.76;
/** Hook-to-hook distance, as a share of the garments' width. Garments hang side-on (narrow), so this packs them with a slight overlap. */
const SPACING = 0.36;

/**
 * Hangs n garments along the rail, packed: the front one (index 0, on the right) smallest, each
 * one further back bigger and baggier, and slightly darker. The group is centred on the rail.
 */
function placements(n: number): Placement[] {
  const widths = Array.from({ length: n }, (_, i) => {
    const depth = n === 1 ? 0 : i / (n - 1); // 0 front … 1 back
    return BACK_WIDTH * (FRONT_SHARE + (1 - FRONT_SHARE) * depth);
  });
  const gaps = widths.slice(1).map((w, i) => ((w + widths[i]!) / 2) * SPACING);
  const span = gaps.reduce((a, b) => a + b, 0);
  const middle = (RAIL.back.x + RAIL.front.x) / 2 + 20;
  let x = middle + span / 2;
  return widths.map((width, index) => {
    if (index > 0) x -= gaps[index - 1]!;
    const t = (x - RAIL.back.x) / (RAIL.front.x - RAIL.back.x);
    const depth = n === 1 ? 0 : index / (n - 1);
    return {
      index,
      x,
      y: RAIL.back.y + (RAIL.front.y - RAIL.back.y) * t,
      width,
      light: 1 - 0.25 * depth,
    };
  });
}

export function Hero({ slides }: { slides: HomeSlide[] }) {
  const reduced = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [firstShow, setFirstShow] = useState(true);
  const touch = useSyncExternalStore(noSubscribe, isTouchScreen, () => false);
  const dragged = useRef(false);
  const total = slides.length;
  const slide = slides[index];
  const products = useMemo(
    () =>
      (slide?.products ?? [])
        .filter((p) => p.imageUrl)
        // Real photos first; labelled placeholder drawings (.svg) only fill the rest of the rail.
        .sort((a, b) => Number(isDrawing(a.imageUrl!)) - Number(isDrawing(b.imageUrl!)))
        .slice(0, MAX_ON_RAIL),
    [slide],
  );
  const places = useMemo(() => placements(products.length), [products.length]);

  const go = (step: number) => {
    if (total < 2) return;
    setFirstShow(false);
    setIndex((i) => (i + step + total) % total);
  };

  const onSwipe = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 60) go(info.offset.x < 0 ? 1 : -1);
  };

  // The rack lights up, the garments arrive one by one (back first), then the text.
  const garmentDelay = (i: number) =>
    reduced ? 0 : (firstShow ? LIGHT_IN_S : 0.1) + (products.length - 1 - i) * STEP_S;
  const textDelay = reduced ? 0 : LIGHT_IN_S + products.length * STEP_S + 0.2;
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section aria-label="Featured" className="relative -mt-16 px-2 pt-2 md:px-3 md:pt-3">
      <div className="relative flex flex-col overflow-hidden rounded-[14px] border border-white/10 md:block md:h-[max(620px,min(calc(100svh-24px),940px))]">
        <Room />

        {/* Text, left. */}
        <motion.div
          className="relative z-20 flex flex-col items-start px-6 pt-28 md:absolute md:inset-y-0 md:left-[8%] md:justify-center md:px-0 md:pt-0"
          initial={reduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: textDelay, ease: calm }}
        >
          <h1 className="text-[clamp(48px,6.6vw,96px)] leading-[1] font-medium tracking-[-0.01em] text-champagne">
            Premium
            <br />
            Streetwear.
          </h1>
          <p className="mt-5 text-[clamp(16px,1.45vw,20px)] font-normal text-warm-white">
            Redefined for the bold.
          </p>
          <Link
            href="/products"
            className="mt-8 inline-flex items-center gap-3 rounded-[4px] bg-gold px-6 py-3 text-sm font-medium text-ink-black transition-colors hover:bg-champagne"
          >
            Shop the Collection <ArrowRightIcon />
          </Link>
        </motion.div>

        {/* The rack, right. Swipe it on a phone to change category. */}
        <motion.div
          className="relative z-10 aspect-[6/5] w-full md:absolute md:top-[13%] md:right-[3%] md:bottom-0 md:w-auto"
          drag={touch && total > 1 ? 'x' : false}
          dragSnapToOrigin
          dragElastic={0.15}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={onSwipe}
          onClickCapture={(e) => {
            if (dragged.current) {
              e.preventDefault();
              e.stopPropagation();
              dragged.current = false;
            }
          }}
          style={{ touchAction: 'pan-y' }}
        >
          <motion.div
            className="absolute inset-0"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: LIGHT_IN_S, ease: 'easeOut' }}
          >
            <RackReflection />
            <Rack />
          </motion.div>
          <AnimatePresence mode="wait" initial>
            <motion.div key={slide?.category.slug ?? 'empty'} className="absolute inset-0">
              {products.map((p, i) => (
                <HangingGarment
                  key={p.id}
                  product={p}
                  place={places[i]!}
                  enterDelay={garmentDelay(i)}
                />
              ))}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Slide counter, bottom left. */}
        <div className="relative z-20 flex items-center gap-4 px-6 pt-2 pb-6 text-[13px] text-warm-white/85 md:absolute md:bottom-[6%] md:left-[8%] md:p-0">
          <span className="tabular-nums">
            {pad(total ? index + 1 : 0)}/{pad(total)}
          </span>
          <div className="flex rounded-full border border-white/10 bg-white/[0.04]">
            <ArrowButton label="Previous" onClick={() => go(-1)} disabled={total < 2} flip />
            <ArrowButton label="Next" onClick={() => go(1)} disabled={total < 2} />
          </div>
          <span className="sr-only" aria-live="polite">
            {slide ? `${slide.category.name}, ${index + 1} of ${total}` : ''}
          </span>
        </div>

        {/* Scroll down, right. */}
        <button
          type="button"
          onClick={() =>
            document
              .getElementById('more')
              ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
          }
          className="absolute top-[57%] right-[3%] z-20 hidden cursor-pointer items-center gap-3 text-left text-[13px] leading-snug text-warm-white/85 transition-colors hover:text-champagne md:flex"
        >
          <svg viewBox="0 0 24 36" width="22" height="34" fill="none" aria-hidden="true">
            <rect
              x="1"
              y="1"
              width="22"
              height="34"
              rx="11"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <path d="M12 8v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>
            Scroll
            <br />
            Down
          </span>
        </button>
      </div>
    </section>
  );
}

function ArrowButton({
  label,
  onClick,
  disabled,
  flip = false,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  flip?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 w-10 cursor-pointer items-center justify-center text-warm-white/80 transition-colors hover:text-champagne disabled:cursor-default disabled:opacity-40"
    >
      <span className={flip ? 'rotate-180' : ''}>
        <ArrowRightIcon />
      </span>
    </button>
  );
}
