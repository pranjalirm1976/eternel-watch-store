// The showroom behind the hero: a dark room, warm light from the top left, a glossy floor and a
// black clothing rack edged in gold light. Drawn with CSS gradients and SVG only.
import type { CSSProperties } from 'react';

/** The rack's top rail in the 600 × 500 drawing: back (left) to front (right). */
export const RAIL = { back: { x: 95, y: 150 }, front: { x: 440, y: 25 } };
/** The rail bar's thickness in drawing units; the hooks curl over it. */
export const RAIL_THICKNESS = 5;
/** The rail's slope: how far it rises per unit to the right (it climbs towards the front). */
export const RAIL_RISE = (RAIL.back.y - RAIL.front.y) / (RAIL.front.x - RAIL.back.x);

const GOLD = '#C9A568';
const GOLD_LIGHT = '#F0D9A8';

/** The room, behind everything; fills the hero. */
export function Room() {
  const layer: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' };
  return (
    <div aria-hidden="true" style={layer}>
      <div
        style={{
          ...layer,
          background: 'linear-gradient(180deg, #0c0c0c 0%, #121212 55%, #0a0a0a 100%)',
        }}
      />
      {/* Warm light falling from the top left. */}
      <div
        style={{
          ...layer,
          background:
            'radial-gradient(70% 85% at 12% -8%, rgb(232 216 184 / 0.13), transparent 60%), radial-gradient(40% 50% at 30% 10%, rgb(201 165 104 / 0.06), transparent 70%)',
        }}
      />
      {/* The darker wall panel on the right, with a faint edge. */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: '20%',
          right: 0,
          width: '11%',
          background: 'linear-gradient(90deg, #0b0b0b, #070707)',
          boxShadow: 'inset 1px 0 0 rgb(245 241 233 / 0.05)',
        }}
      />
      {/* Glossy floor from about 80% down. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '21%',
          background:
            'linear-gradient(180deg, #151515 0%, #0b0b0b 35%, #060606 100%), radial-gradient(60% 120% at 62% 0%, rgb(245 241 233 / 0.05), transparent 70%)',
          backgroundBlendMode: 'screen',
          boxShadow: 'inset 0 1px 0 rgb(245 241 233 / 0.06)',
        }}
      />
      {/* Vignette. */}
      <div
        style={{
          ...layer,
          background:
            'radial-gradient(120% 95% at 55% 45%, transparent 55%, rgb(0 0 0 / 0.65) 100%)',
        }}
      />
    </div>
  );
}

/** The light strip, the rack and the gold glow, in the 600 × 500 drawing. */
export function Rack({ glow = true, panel = true }: { glow?: boolean; panel?: boolean }) {
  const frame = [
    `M${RAIL.back.x} ${RAIL.back.y} L95 420`, // back upright
    `M${RAIL.front.x} ${RAIL.front.y} L440 458`, // front upright
    'M95 420 L440 458', // base rail
    'M62 430 L132 410', // back foot
    'M398 467 L492 447', // front foot
  ];
  const lit = ['M440 25 L440 458', 'M95 420 L440 458', 'M398 467 L492 447', 'M62 430 L132 410'];
  const arch = 'M452 120 C520 140 548 220 548 300 L548 452';
  const rail = `M${RAIL.back.x} ${RAIL.back.y} L${RAIL.front.x} ${RAIL.front.y}`;
  return (
    <svg
      viewBox="0 0 600 500"
      className="absolute inset-0 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <filter id="rack-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="rack-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <linearGradient id="strip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5f1e9" stopOpacity="0" />
          <stop offset="0.3" stopColor="#f5f1e9" stopOpacity="0.55" />
          <stop offset="0.85" stopColor="#e8d8b8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#e8d8b8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rack-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a1816" />
          <stop offset="1" stopColor="#0b0b0b" />
        </linearGradient>
        <radialGradient id="rack-panel-light" cx="0.5" cy="0.38" r="0.6">
          <stop offset="0" stopColor="#e8d8b8" stopOpacity="0.1" />
          <stop offset="1" stopColor="#e8d8b8" stopOpacity="0" />
        </radialGradient>
        {/* Brushed metal across the bar's thickness. */}
        <linearGradient id="rail-metal" x1="0" y1="0" x2="0.12" y2="1">
          <stop offset="0" stopColor="#9a958c" />
          <stop offset="0.45" stopColor="#4a4846" />
          <stop offset="1" stopColor="#1a1a1a" />
        </linearGradient>
      </defs>

      {/* A dark panel behind the rack, softly lit in the middle, so the garments stand out. */}
      {panel && (
        <g>
          <rect
            x="56"
            y="0"
            width="508"
            height="436"
            rx="14"
            fill="url(#rack-panel)"
            stroke="rgb(245 241 233 / 0.07)"
          />
          <rect x="56" y="0" width="508" height="436" rx="14" fill="url(#rack-panel-light)" />
        </g>
      )}

      {/* The faint vertical light strip behind the rack. */}
      <rect
        x="16"
        y="-30"
        width="34"
        height="470"
        fill="url(#strip)"
        opacity="0.18"
        filter="url(#rack-soft)"
      />
      <rect x="30" y="-10" width="5" height="440" fill="url(#strip)" opacity="0.5" />

      {glow && (
        <g>
          {/* A warm pool of light on the floor under the base. */}
          <ellipse
            cx="300"
            cy="450"
            rx="230"
            ry="22"
            fill={GOLD}
            opacity="0.16"
            filter="url(#rack-soft)"
          />
          <path
            d={arch}
            fill="none"
            stroke={GOLD}
            strokeWidth="10"
            opacity="0.35"
            filter="url(#rack-glow)"
          />
          <path d={arch} fill="none" stroke={GOLD_LIGHT} strokeWidth="1.2" opacity="0.8" />
        </g>
      )}

      {/* The black metal frame, with a thin highlight. */}
      {frame.map((d) => (
        <path key={d} d={d} stroke="#050505" strokeWidth="7" strokeLinecap="round" fill="none" />
      ))}
      {frame.map((d) => (
        <path
          key={`${d}h`}
          d={d}
          stroke="#2c2c2c"
          strokeWidth="1"
          strokeLinecap="round"
          fill="none"
          transform="translate(-1.5 -1)"
        />
      ))}

      {glow &&
        lit.map((d) => (
          <g key={d}>
            <path
              d={d}
              stroke={GOLD}
              strokeWidth="8"
              opacity="0.55"
              filter="url(#rack-glow)"
              fill="none"
            />
            <path
              d={d}
              stroke={GOLD_LIGHT}
              strokeWidth="1.3"
              opacity="0.95"
              fill="none"
              transform="translate(2.5 0)"
            />
          </g>
        ))}

      {/* The top rail: one thin metal bar, edged in gold light, upright to upright. */}
      {glow && (
        <path
          d={rail}
          stroke={GOLD}
          strokeWidth="10"
          opacity="0.5"
          filter="url(#rack-glow)"
          fill="none"
        />
      )}
      <path
        d={rail}
        stroke="url(#rail-metal)"
        strokeWidth={RAIL_THICKNESS}
        strokeLinecap="round"
        fill="none"
      />
      {glow && (
        <path
          d={rail}
          stroke={GOLD_LIGHT}
          strokeWidth="1.2"
          opacity="0.95"
          fill="none"
          transform={`translate(0 ${-RAIL_THICKNESS / 2})`}
        />
      )}
    </svg>
  );
}

/** The rack's reflection: a flipped, faded and blurred copy, standing on the floor line. */
export function RackReflection() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        transform: 'scaleY(-1)',
        transformOrigin: '50% 90%',
        opacity: 0.22,
        filter: 'blur(2.5px)',
        // In the copy's own (unflipped) space: keep the base, fade out towards the top.
        maskImage: 'linear-gradient(0deg, black 0%, black 18%, transparent 42%)',
        WebkitMaskImage: 'linear-gradient(0deg, black 0%, black 18%, transparent 42%)',
      }}
    >
      <Rack panel={false} />
    </div>
  );
}
