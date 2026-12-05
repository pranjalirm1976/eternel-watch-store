'use client';

import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { ProductCard } from '@shop/shared';
import { useHangerTurn } from './turn';

export interface Placement {
  /** Hook position in the showroom's 600 × 500 drawing. */
  x: number;
  y: number;
  /** 1 for the front garment, smaller further back. */
  scale: number;
  /** 1 for the front garment, darker further back. */
  light: number;
  /** Order on the rail: 0 is the front. */
  index: number;
}

/** Front garment width in drawing units; the photo canvas is 4:5. */
const FRONT_WIDTH = 300;

export function HangingGarment({
  product,
  place,
  shift,
  enterDelay,
  onActive,
}: {
  product: ProductCard;
  place: Placement;
  /** Pixels to move aside while a neighbour is turned to the front. */
  shift: number;
  enterDelay: number;
  onActive: (active: boolean) => void;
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
        onActive(false);
      }
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [turned, rest, turnTo, onActive]);

  const turnToFront = () => {
    void turnTo('front');
    onActive(true);
  };
  const turnBack = () => {
    void turnTo(rest);
    onActive(false);
  };

  const width = (FRONT_WIDTH * place.scale) / 6; // % of the 600-wide drawing
  const idle = {
    '--sway-time': `${5 + ((place.index * 7) % 5) * 0.45}s`,
    '--sway-delay': `${-((place.index * 1.3) % 4)}s`,
  } as CSSProperties;

  return (
    <motion.div
      className="absolute"
      style={{
        left: `${place.x / 6}%`,
        top: `${place.y / 5}%`,
        width: `${width}%`,
        marginLeft: `-${width / 2}%`,
        zIndex: 100 - place.index,
        transformOrigin: '50% 0',
      }}
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: '55%', y: '-18%', rotate: 0 }}
      animate={
        reduced
          ? { opacity: 1, x: shift }
          : { opacity: 1, x: shift, y: 0, rotate: [5, -2.2, 0.9, 0] }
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
            <Hook />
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

/** The metal hook: it never turns. */
function Hook() {
  return (
    <svg viewBox="0 0 40 26" className="mx-auto block w-[15%]" aria-hidden="true">
      <path
        d="M20 26V15c0-3 0-5-3-7.5-2.5-2-2.2-6 .8-7 3-1 5.6 1 5.4 3.6"
        fill="none"
        stroke="url(#hook-metal)"
        strokeWidth="2"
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
