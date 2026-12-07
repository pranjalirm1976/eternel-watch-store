/**
 * Shared, mutable scroll state.
 *
 * GSAP writes into this object every scroll tick and the 3D scene reads it
 * inside useFrame. It is deliberately NOT React state: updating React state
 * 60 times a second would re-render the whole tree. A plain object is free.
 */
export const scrollState = {
  /** 0 → 1 across the whole story. */
  progress: 0,
  /** The smoothed progress the 3D scene is currently showing (WatchModel writes it). */
  explode: 0,
  /** Index of the story beat currently in view (0–4, see content/story.ts). */
  section: 0,
};
