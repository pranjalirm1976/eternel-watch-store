'use client';

import { Environment, Lightformer } from '@react-three/drei';

/**
 * Cinematic product lighting, built entirely in code (no HDR download).
 *
 * <Environment> renders these glowing panels into a reflection map once
 * (frames={1}), so polished titanium, gold and sapphire reflect a real
 * "studio" — softboxes and thin strip lights, like a watch photo shoot.
 *
 * The rule from product photography: keep the space IN FRONT of the dial
 * dark, so the dial stays deep green and the glass shows only one clean
 * streak. Lights sit above, behind and to the sides, where they draw bright
 * edges along the case, bezel and lugs instead.
 */
/** Champagne gold for the rim lights. */
const RIM_GOLD = '#D4AF37';

export function StudioLighting() {
  return (
    <>
      <Environment resolution={256} frames={1}>
        {/* Overhead key softbox, slightly behind: lights the top of the case */}
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[0, 4, -2]}
          scale={[5, 2, 1]}
          target={[0, 0, 0]}
        />
        {/* Thin vertical strips left and right: crisp highlights on case flanks */}
        <Lightformer
          form="rect"
          intensity={5}
          position={[4, 0.5, 0]}
          scale={[0.25, 6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[-4, 0.5, -0.5]}
          scale={[0.25, 6, 1]}
          target={[0, 0, 0]}
        />
        {/* One narrow diagonal strip in front: the signature streak across the crystal */}
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[-1.5, 1.2, 4]}
          rotation-z={0.6}
          scale={[0.15, 3, 1]}
          target={[0, 0, 0]}
        />
        {/* Warm champagne bounce from below */}
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#c6a46a"
          position={[0, -4, 1]}
          scale={[6, 1, 1]}
          target={[0, 0, 0]}
        />
        {/* Champagne-gold rim strips BEHIND the watch: polished titanium edges,
            the bezel's outer bevel and the gold hands pick up a warm outline
            against the black background, as in the studio render. */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color={RIM_GOLD}
          position={[-3.2, 1, -3]}
          scale={[0.3, 5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color={RIM_GOLD}
          position={[3.2, 0.6, -3.2]}
          scale={[0.3, 5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color={RIM_GOLD}
          position={[0, 3.2, -3.5]}
          scale={[5, 0.25, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <directionalLight position={[-0.8, 0.9, 0.15]} intensity={1.4} color="#ffffff" />
      <directionalLight position={[0.4, -0.1, -0.4]} intensity={1.2} color="#c6a46a" />
      {/* Warm back-lights (rim): from behind, either side, so they only graze edges. */}
      <directionalLight position={[-0.7, 0.5, -0.9]} intensity={1.3} color={RIM_GOLD} />
      <directionalLight position={[0.9, 0.35, -0.7]} intensity={0.8} color={RIM_GOLD} />
    </>
  );
}
