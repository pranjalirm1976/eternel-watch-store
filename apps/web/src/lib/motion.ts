// The storefront's motion tokens (see DESIGN.md). Durations are in seconds.
import type { Transition } from 'framer-motion';

export const fast: Transition = { duration: 0.15, ease: 'easeOut' };

export const drawer: Transition = { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] };

export const flight: Transition = { duration: 0.5, ease: [0.6, 0, 0.2, 1] };

export const rackSpring: Transition = { type: 'spring', stiffness: 260, damping: 30 };

export const swingSpring: Transition = { type: 'spring', stiffness: 120, damping: 6 };
