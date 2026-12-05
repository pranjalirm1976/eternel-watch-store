// The storefront's motion tokens (see DESIGN.md). Calm: no bouncing. Durations in seconds.
import type { Transition } from 'framer-motion';

const calm = [0.2, 0.8, 0.2, 1] as const;

export const fade: Transition = { duration: 0.2, ease: calm };

export const slide: Transition = { duration: 0.3, ease: calm };

export const drawer: Transition = { duration: 0.35, ease: calm };

export const snap: Transition = { duration: 0.6, ease: calm };
