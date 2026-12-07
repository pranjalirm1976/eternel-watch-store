'use client';

import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { gsap } from '@/lib/gsap';

/**
 * Keeps the watch centred and fully in frame at any screen shape.
 *
 * We decide how much of the scene must be visible (in metres) — enough for
 * the fully exploded watch — then move the camera back until it fits both
 * the height AND the width. Portrait phones are width-limited, so the camera
 * simply steps back further there.
 */
const FRAME_HEIGHT = 0.115; // metres of scene that must fit vertically
const FRAME_WIDTH = 0.085; // metres that must fit horizontally

/** `standBack` 1 is the framing above; 1.5 is half as far away again. Changes glide. */
export function ResponsiveCamera({
  standBack = 1,
  reducedMotion = false,
}: {
  standBack?: number;
  reducedMotion?: boolean;
}) {
  const get = useThree((s) => s.get);
  // Not `size` itself: that also changes when the page scrolls.
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const factor = useRef(standBack); // where the glide is now

  useEffect(() => {
    // Read the camera inside the effect: three.js objects are mutable by design.
    const camera = get().camera as PerspectiveCamera;
    const aspect = width / height;
    const halfFov = (camera.fov * Math.PI) / 360;
    const neededHeight = Math.max(FRAME_HEIGHT, FRAME_WIDTH / aspect);
    const distance = (neededHeight / 2 / Math.tan(halfFov)) * factor.current;
    camera.position.setLength(distance); // keeps the angle the visitor has turned it to
    camera.near = distance / 50;
    camera.far = distance * 10;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [get, width, height]);

  useEffect(() => {
    if (factor.current === standBack) return;
    let last = factor.current;
    const tween = gsap.to(factor, {
      current: standBack,
      duration: reducedMotion ? 0 : 1.4,
      ease: 'power3.inOut',
      onUpdate: () => {
        // Scaling keeps the angle the visitor has turned the watch to.
        get().camera.position.multiplyScalar(factor.current / last);
        last = factor.current;
        get().invalidate();
      },
    });
    return () => void tween.kill();
  }, [get, standBack, reducedMotion]);

  return null;
}
