'use client';

/**
 * One place to import GSAP from.
 * Registering plugins here (once) means every component gets the same,
 * already-configured gsap + ScrollTrigger instance.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  // Phones resize the viewport when the address bar slides in/out during a
  // touch scroll. Recalculating every trigger then causes a visible hitch in
  // the scrubbed animation; the story uses lvh/svh units, so skip it.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export { gsap, ScrollTrigger, useGSAP };
