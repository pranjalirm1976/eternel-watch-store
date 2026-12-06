'use client';

import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { ProductCard } from '@shop/shared';
import { RAIL_RISE, RAIL_THICKNESS } from './Showroom';
import { useHangerTurn } from './turn';

export interface Placement {
  /** Where the hook sits on the rail, in the showroom's 600 × 500 drawing. */
  x: number;
  y: number;
  /** Garment width in drawing units (the photo canvas is 4:5). */
  width: number;
  /** 1 for the front garment, darker further back. */
  light: number;
  /** Order on the rail: 0 is the front. */
  index: number;
}

// The hook, in its own 40 × 44 box. The rail runs through the middle of the curl at HOOK_BAR.
const HOOK_W = 24; // drawing units
const HOOK_UNIT = HOOK_W / 40; // drawing units per hook-box unit
const HOOK_BAR = { x: 20, y: 14 };
const HOOK_R = 8;
/**
 * The hook rises in front of the rail, curls over the top and ends where its tip meets the top
 * edge of the bar: from there on the bar hides it, so it reads as hooked over the rail.
 */
const HOOK_PATH = (() => {
  const halfBar = RAIL_THICKNESS / 2 / HOOK_UNIT;
  // Find the angle (from the top of the curl) where the curl meets the bar's top edge.
  let a = 0;
  while (a < Math.PI / 2) {
    const x = HOOK_R * Math.sin(a);
    if (HOOK_R * Math.cos(a) <= RAIL_RISE * x + halfBar) break;
    a += 0.01;
  }
  const { x: cx, y: cy } = HOOK_BAR;
  const end = { x: cx + HOOK_R * Math.sin(a), y: cy - HOOK_R * Math.cos(a) };
  return [
    `M${cx} 44V${cy + 12}`,
    `C${cx} ${cy + 6} ${cx - HOOK_R} ${cy + 5} ${cx - HOOK_R} ${cy}`,
    `A${HOOK_R} ${HOOK_R} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
  ].join('');
})();

export function HangingGarment({
  product,
  place,
  enterDelay,
}: {
  product: ProductCard;
  place: Placement;
  enterDelay: number;
}) {
  const reduced = useReducedMotion() ?? false;
  const front = product.imageUrl!;
  const side = product.sideImageUrl;
  const { rest, face, rotate, sway, filter, hangerScale, hangerOpacity, turnTo } = useHangerTurn({
    canTurn: Boolean(side),
    reduced,
  });
  const pointer = useRef<string>('mouse');
  const turned = face !== rest;
  const ref = useRef<HTMLAnchorElement>(null);

  // On a phone, tapping anywhere else turns the garment back.
  useEffect(() => {
    if (!turned) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        void turnTo(rest);
      }
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [turned, rest, turnTo]);

  const turnToFront = () => void turnTo('front');
  const turnBack = () => void turnTo(rest);

  const width = place.width / 6; // % of the 600-wide drawing
  // The box starts above the rail, so that the rail passes through the hook's curl.
  const top = (place.y - HOOK_BAR.y * HOOK_UNIT) / 5; // % of the 500-high drawing
  const idle = {
    '--sway-time': `${5 + ((place.index * 7) % 5) * 0.45}s`,
    '--sway-delay': `${-((place.index * 1.3) % 4)}s`,
  } as CSSProperties;

  return (
    <motion.div
      className="absolute"
      style={{
        left: `${place.x / 6}%`,
        top: `${top}%`,
        width: `${width}%`,
        marginLeft: `-${width / 2}%`,
        // A turned garment comes forward; the others stay where they are.
        zIndex: turned ? 200 : 100 - place.index,
        transformOrigin: '50% 0',
      }}
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: '55%', y: '-18%', rotate: 0 }}
      animate={
        reduced ? { opacity: 1, x: 0 } : { opacity: 1, x: 0, y: 0, rotate: [5, -2.2, 0.9, 0] }
      }
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: '-45%', y: '14%' }}
      transition={{
        opacity: { duration: 0.35, delay: enterDelay },
        x: { duration: 0.6, delay: enterDelay, ease: [0.2, 0.8, 0.2, 1] },
        y: { duration: 0.6, delay: enterDelay, ease: [0.2, 0.8, 0.2, 1] },
        rotate: { duration: 1.1, delay: enterDelay + 0.35, ease: 'easeOut' },
      }}
    >
      <div className={reduced ? '' : 'hang-idle'} style={idle}>
        <motion.div style={{ rotate: sway, transformOrigin: '50% 0' }}>
          <Link
            ref={ref}
            href={`/products/${product.slug}`}
            aria-label={product.title}
            className="group block outline-offset-4"
            draggable={false}
            onPointerDown={(e) => (pointer.current = e.pointerType)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && turnToFront()}
            onPointerLeave={(e) => e.pointerType === 'mouse' && turnBack()}
            onFocus={turnToFront}
            onBlur={turnBack}
            onClick={(e) => {
              // On a phone the first tap turns the garment, the second opens it.
              if (pointer.current !== 'mouse' && side && !turned) {
                e.preventDefault();
                turnToFront();
              }
            }}
          >
            <Hook width={(HOOK_W / place.width) * 100} />
            <div style={{ perspective: '900px' }} className="-mt-[1%]">
              <motion.div
                className="relative"
                style={{
                  rotateY: rotate,
                  filter,
                  transformOrigin: '50% 0',
                  willChange: 'transform',
                }}
              >
                {/* At the shoulders, behind the garment. Edge-on (side view) it disappears. */}
                <motion.div
                  style={{ scaleX: hangerScale, opacity: hangerOpacity }}
                  className="absolute top-[1.5%] left-[13%] z-0 w-[74%]"
                >
                  <WoodenHanger />
                </motion.div>
                <div
                  className="relative z-10 aspect-[4/5]"
                  style={{ filter: `brightness(${place.light})` }}
                >
                  <Photo
                    src={front}
                    shown={face === 'front'}
                    reduced={reduced}
                    alt={product.title}
                  />
                  {side && <Photo src={side} shown={face === 'side'} reduced={reduced} alt="" />}
                </div>
              </motion.div>
            </div>
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
}

function Photo({
  src,
  shown,
  reduced,
  alt,
}: {
  src: string;
  shown: boolean;
  reduced: boolean;
  alt: string;
}) {
  return (
    // A plain <img>: product photos may come from any link an admin pastes.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={shown ? alt : ''}
      draggable={false}
      decoding="async"
      className="absolute inset-0 h-full w-full object-contain object-top select-none"
      style={{
        opacity: shown ? 1 : 0,
        transition: reduced ? 'opacity 200ms ease' : 'none',
      }}
    />
  );
}

/** The metal hook over the rail: it never turns. `width` is in % of the garment's width. */
function Hook({ width }: { width: number }) {
  return (
    <svg
      viewBox="0 0 40 44"
      className="relative z-20 mx-auto block overflow-visible"
      style={{ width: `${width}%` }}
      aria-hidden="true"
    >
      <path
        d={HOOK_PATH}
        fill="none"
        stroke="url(#hook-metal)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="hook-metal" x1="0" x2="1">
          <stop offset="0" stopColor="#6b6b6b" />
          <stop offset="0.5" stopColor="#d6d6d6" />
          <stop offset="1" stopColor="#5a5a5a" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** The light wooden shoulder bar; it turns with the garment. */
function WoodenHanger() {
  return (
    <svg viewBox="0 0 200 34" className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6c99a" />
          <stop offset="0.55" stopColor="#c89c63" />
          <stop offset="1" stopColor="#8c6538" />
        </linearGradient>
      </defs>
      <path
        d="M100 4c-14 0-26 6-46 14L10 28c-6 2-6 6 1 6h178c7 0 7-4 1-6l-44-10C126 10 114 4 100 4Z"
        fill="url(#wood)"
      />
      <ellipse cx="100" cy="6" rx="6" ry="3" fill="#b9b9b9" />
    </svg>
  );
}
