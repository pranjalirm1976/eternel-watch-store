import type { WatchPartName } from '@/lib/watch-parts';

/**
 * Stage 3: how the scroll story moves the watch.
 *
 * Everything here is a pure function of scroll progress p (0 → 1), so the same
 * p always gives the same pose: scrolling back up rebuilds the watch exactly.
 * Each part travels from its Blender position (`base`) to base + its Blender
 * `explode_offset_gltf`, along the watch's own axis. Nothing else moves.
 */

/** Parts leave in three waves, outermost first, matching the copy beats. */
const WAVES: { from: number; to: number; parts: WatchPartName[] }[] = [
  // 20–40 %: sapphire crystal & bezel lift off the case
  { from: 0.17, to: 0.38, parts: ['SapphireCrystal', 'TitaniumBezel'] },
  // 45–65 %: hands, indices and dial rise in layers
  {
    from: 0.42,
    to: 0.63,
    parts: ['SecondHand', 'MinuteHand', 'HourHand', 'HourMarkers', 'WatchDial'],
  },
  // 70–90 %: the movement and caseback drop away, crown and strap pull clear
  {
    from: 0.66,
    to: 0.87,
    parts: [
      'ExhibitionCaseback',
      'RearSapphireGlass',
      'AutomaticRotor',
      'LeatherStrap_Upper',
      'LeatherStrap_Lower',
      'BalanceCock',
      'BalanceWheel',
      'Escapement',
      'Crown',
      'GearTrain',
      'MainMovementPlate',
    ],
  },
];

/** 90–100 %: everything returns home, innermost first, for the closing hero frame. */
const REASSEMBLE = { from: 0.89, to: 0.975 };
/** Share of a wave's span used to offset one part from the next. */
const STAGGER = 0.45;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Same curve as GSAP's power3.inOut. */
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Each part's slot inside its wave: [wave start, wave end, index, wave size]. */
const SLOTS = new Map<WatchPartName, { from: number; to: number; i: number; n: number }>();
for (const w of WAVES)
  w.parts.forEach((name, i) => SLOTS.set(name, { from: w.from, to: w.to, i, n: w.parts.length }));

function staggered(t: number, i: number, n: number) {
  if (n <= 1) return easeInOutCubic(t);
  const delay = (i / (n - 1)) * STAGGER;
  return easeInOutCubic(clamp01((t - delay) / (1 - STAGGER)));
}

/** 0 = assembled, 1 = at its full exploded offset. WatchCase (the anchor) is always 0. */
export function explodeAmount(name: WatchPartName, p: number): number {
  const slot = SLOTS.get(name);
  if (!slot) return 0;
  const out = staggered(clamp01((p - slot.from) / (slot.to - slot.from)), slot.i, slot.n);
  // Reassemble in reverse order: the part that left last comes back first.
  const back = staggered(
    clamp01((p - REASSEMBLE.from) / (REASSEMBLE.to - REASSEMBLE.from)),
    slot.n - 1 - slot.i,
    slot.n,
  );
  return out * (1 - back);
}

/**
 * Presentation pose at key scroll positions: rotation (radians, order YXZ) and
 * scale. While exploded the watch tips its axis upright, so the layers stack
 * vertically as in the Blender exploded render, and steps back a little (scale)
 * so the whole column fits between the copy on either side.
 * The Y turn stays moderate: past about −0.8 the straps swing sideways into the text.
 */
export interface Pose {
  x: number;
  y: number;
  s: number;
}
export const HERO_POSE: Pose = { x: Math.PI / 2 - 0.42, y: -0.38, s: 1 };
const POSES: (Pose & { at: number })[] = [
  { at: 0, ...HERO_POSE },
  { at: 0.12, ...HERO_POSE },
  { at: 0.38, x: 0.66, y: -0.62, s: 0.92 },
  { at: 0.63, x: 0.52, y: -0.7, s: 0.86 },
  { at: 0.87, x: 0.42, y: -0.78, s: 0.8 },
  { at: 0.9, x: 0.42, y: -0.78, s: 0.8 },
  { at: 1, ...HERO_POSE },
];

export function poseAt(p: number): Pose {
  const q = clamp01(p);
  for (let k = 1; k < POSES.length; k++) {
    const a = POSES[k - 1];
    const b = POSES[k];
    if (q <= b.at) {
      const t = easeInOutCubic(b.at === a.at ? 1 : (q - a.at) / (b.at - a.at));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: a.s + (b.s - a.s) * t };
    }
  }
  return HERO_POSE;
}
