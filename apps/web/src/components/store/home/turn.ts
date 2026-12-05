'use client';

// The 90° hanger turn (DESIGN.md section 8). A garment rests on one face (its side photo when it
// has one), turns its photo edge-on, swaps to the other photo at the midpoint, then overshoots
// about 3° and settles once, like a hanging weight. Without a side photo it only sways: a photo
// is never mirrored to stand in for another view.
import {
  animate,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Face = 'side' | 'front';

/** Starts slowly, like a weight beginning to move. */
const EASE_IN = [0.55, 0, 0.85, 0.45] as const;
/** Comes out of the edge-on point quickly, then slows. */
const EASE_OUT = [0.15, 0.6, 0.35, 1] as const;
const HALF_TURN_S = 0.22;
const SETTLE_S = 0.38;
const OVERSHOOT_DEG = 3;

export function useHangerTurn({ canTurn, reduced }: { canTurn: boolean; reduced: boolean }) {
  const rest: Face = canTurn ? 'side' : 'front';
  const rotate = useMotionValue(0);
  const sway = useMotionValue(0);
  const [face, setFace] = useState<Face>(rest);
  const faceRef = useRef<Face>(rest);
  const runId = useRef(0);
  const running = useRef<AnimationPlaybackControls | null>(null);

  // A garment turned away from the light looks a little darker.
  const filter = useTransform(
    rotate,
    (r) => `brightness(${(1 - 0.18 * Math.abs(Math.sin((r * Math.PI) / 180))).toFixed(3)})`,
  );
  // How far round the garment is, side (0) to front (1), so the hanger can turn with it.
  const progress = useTransform(rotate, (r) =>
    faceRef.current === 'side' ? Math.abs(r) / 180 : 0.5 + (90 - Math.abs(r)) / 180,
  );
  const hangerScale = useTransform(progress, (p) => Math.max(0.05, Math.sin((p * Math.PI) / 2)));
  // Seen edge-on, a flat hanger is just a line hidden in the collar: fade it out.
  const hangerOpacity = useTransform(progress, (p) => Math.min(1, Math.max(0, (p - 0.12) / 0.4)));

  useEffect(() => () => running.current?.stop(), []);

  const show = useCallback((next: Face) => {
    faceRef.current = next;
    setFace(next);
  }, []);

  const turnTo = useCallback(
    async (target: Face) => {
      const id = ++runId.current;
      running.current?.stop();

      if (!canTurn) {
        if (target === 'front' && !reduced) {
          running.current = animate(sway, [sway.get(), 1.5, -1.1, 0.5, 0], {
            duration: 1.6,
            ease: 'easeInOut',
          });
        }
        return;
      }
      if (reduced) {
        show(target); // the photos crossfade (CSS)
        return;
      }

      if (faceRef.current !== target) {
        // Turn the photo that shows now until it is edge-on, from wherever it is.
        const edge = target === 'front' ? 90 : -90;
        const left = Math.abs(edge - rotate.get()) / 90;
        running.current = animate(rotate, edge, {
          duration: HALF_TURN_S * Math.min(1, Math.max(left, 0.25)),
          ease: EASE_IN,
        });
        await running.current;
        if (id !== runId.current) return;
        show(target);
        rotate.set(-edge);
      }

      // Come round to face the viewer, swing just past, and settle once.
      const from = rotate.get();
      const towards = from < 0 ? 1 : -1;
      running.current = animate(rotate, [from, OVERSHOOT_DEG * towards, -1 * towards, 0], {
        duration: SETTLE_S,
        times: [0, 0.6, 0.85, 1],
        ease: [EASE_OUT, 'easeInOut', 'easeInOut'],
      });
    },
    [canTurn, reduced, rotate, sway, show],
  );

  return { rest, face, rotate, sway, filter, hangerScale, hangerOpacity, turnTo };
}
