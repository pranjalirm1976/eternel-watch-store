import { invalidate } from '@react-three/fiber';
import { gsap } from '@/lib/gsap';
import type { WatchPart } from '@/lib/watch-rig';

/** Moves one part to its exploded position (`up`) or back home. */
export function movePart(
  part: WatchPart,
  up: boolean,
  timing: { duration: number; delay?: number } = { duration: 1.2 },
) {
  const target = up ? part.base.clone().add(part.offset) : part.base;
  gsap.to(part.object.position, {
    x: target.x,
    y: target.y,
    z: target.z,
    ...timing,
    ease: 'power3.inOut',
    overwrite: true,
    onUpdate: () => invalidate(), // the canvas renders on demand: draw each step
  });
}

export function moveAllParts(parts: WatchPart[], up: boolean) {
  parts.forEach((part, i) => movePart(part, up, { duration: 1.4, delay: i * 0.03 }));
}
