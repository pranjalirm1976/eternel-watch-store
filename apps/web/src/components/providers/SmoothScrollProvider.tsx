'use client';

import { useEffect, type ReactNode } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/**
 * Used on "/" only; the shop's other pages keep the browser's own scrolling.
 * Lenis gives the page its weighted, "expensive" scroll feel.
 * GSAP's ticker drives Lenis so that Lenis, ScrollTrigger and our 3D
 * scrub all advance in the same animation frame — no jitter between them.
 *
 * With reduced motion on, Lenis is never created: the browser's native
 * scroll is used and ScrollTrigger still works.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;

    const lenis = new Lenis({
      lerp: 0.085, // lower = smoother/heavier
      smoothWheel: true,
      anchors: true, // "#shop" links glide too
      autoRaf: false, // GSAP's ticker calls raf for us
    });

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [reducedMotion]);

  return <>{children}</>;
}
