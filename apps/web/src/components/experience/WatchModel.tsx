'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AdditiveBlending,
  FrontSide,
  MathUtils,
  type Group,
  type Mesh,
  type MeshPhysicalMaterial,
} from 'three';
import { WATCH_MODEL_URL } from '@/lib/watch-parts';
import { buildWatchRig, type WatchRig } from '@/lib/watch-rig';
import { reportDownloadProgress } from '@/lib/load-progress';
import { scrollState } from '@/lib/scroll-progress';
import { explodeAmount, HERO_POSE, poseAt } from '@/lib/explode-choreography';

/**
 * Presentation angles (radians).
 * glTF is Y-up, so the dial faces the sky when loaded. We tip it towards the
 * camera, leaving a little tilt so the case edge and depth stay visible.
 */
const HERO_TILT_X = HERO_POSE.x; // π/2 − 0.42: dial towards camera, slightly upward
const HERO_TURN_Y = HERO_POSE.y; // −0.38: three-quarter turn, crown side recedes
const PARALLAX = 0.05; // max pointer tilt, radians
/** How quickly the scene catches up with the scroll position (per second). Smooths touch flicks. */
const SCROLL_DAMPING = 7;
const ROTATION_DAMPING = 4;
/** Below this the scene counts as settled and stops asking for frames (progress units / radians). */
const SETTLED = 5e-4;

/**
 * Small, named adjustments where Blender's look and three.js's renderer differ.
 * Blender exports leather "sheen" as full-white, which reads as grey suede in
 * three.js; a low sheen keeps it deep black with a soft grazing highlight.
 * Glass and rubies drop real refraction (see below), so the dial reads clearly
 * and the GPU renders the scene once per frame instead of twice.
 */
function tuneMaterial(material: MeshPhysicalMaterial) {
  // Studio reflections are what sell metal: lift them a touch.
  material.envMapIntensity = 1.15;
  if (material.name === 'MAT_Leather_Black') {
    material.sheenColor.setScalar(0.06);
    material.sheenRoughness = 0.7;
    material.envMapIntensity = 0.5;
  }
  if (material.name === 'MAT_Sapphire_Glass') {
    // Real refraction ("transmission") forces three.js to render the whole scene
    // a second time every frame, and it hazes the dial. Instead the glass is
    // drawn as reflections only: a black surface with additive blending adds
    // its highlights on top of the dial and nothing else, like real sapphire.
    material.transmission = 0;
    material.color.setRGB(0, 0, 0);
    material.transparent = true;
    material.blending = AdditiveBlending;
    material.depthWrite = false;
    material.roughness = 0.02;
    material.side = FrontSide; // outer surface only, so highlights don't double up
    material.envMapIntensity = 0.6; // a clean studio streak, not a mirror
  }
  if (material.name === 'MAT_Movement_Ruby') {
    // Tiny jewels: same reason, keep them a glossy opaque ruby.
    material.transmission = 0;
  }
  if (material.name === 'MAT_Dial_ForestGreen') {
    // The lacquered dial mirrors the big key softbox; soften it to keep the green deep.
    material.envMapIntensity = 0.5;
    material.metalness = 0.2;
    material.clearcoat = 0.45;
  }
}

interface WatchModelProps {
  reducedMotion: boolean;
  /** Home page: parts and angle follow scroll progress (stage 3). /viewer leaves this off. */
  scrollDriven?: boolean;
  onReady?: (rig: WatchRig) => void;
}

export function WatchModel({ reducedMotion, scrollDriven = false, onReady }: WatchModelProps) {
  // `false` = no Draco (not used), `true` = meshopt decoder (our compression).
  // `reportDownloadProgress` feeds real byte progress to the <Loader>.
  const { scene: loaded } = useGLTF(WATCH_MODEL_URL, false, true, reportDownloadProgress);
  // The download is shared by every page, but each canvas gets its own copy of the parts
  // (geometry and materials stay shared). Otherwise leaving the story half taken apart would
  // become the "assembled" position on /viewer, and two canvases would fight over one model.
  const scene = useMemo(() => loaded.clone(true), [loaded]);
  const presentation = useRef<Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  /** Smoothed copy of scrollState.progress that the scene actually shows. */
  const shown = useRef(scrollState.progress);
  const invalidate = useThree((s) => s.invalidate);
  // Portrait phones: the copy sits along the bottom, so the story lifts the watch
  // by 10 % of the visible height (world units at the watch's distance).
  const viewport = useThree((s) => s.viewport);
  const lift = scrollDriven && viewport.aspect < 0.8 ? viewport.height * 0.1 : 0;

  // Map all 19 parts by name, once per loaded scene.
  const rig = useMemo(() => buildWatchRig(scene), [scene]);

  useEffect(() => {
    scene.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      tuneMaterial(mesh.material as MeshPhysicalMaterial);
    });
    onReady?.(rig);
  }, [scene, rig, onReady]);

  // Subtle pointer parallax (desktop only, never with reduced motion).
  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate(); // the canvas renders on demand
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reducedMotion, invalidate]);

  // The canvas renders on demand: each frame below asks for the next one only
  // while something is still catching up (scroll smoothing, parallax), so an
  // idle page costs no GPU work.
  useFrame((_, rawDelta) => {
    const g = presentation.current;
    if (!g) return;
    // After an idle spell the first frame's delta covers the whole pause; cap it
    // so motion eases in rather than jumping. The cap sits well above a slow
    // phone's frame time (~1/15 s) so the scene never falls behind the scroll there.
    const delta = Math.min(rawDelta, 0.1);
    let moving = false;

    let pose = HERO_POSE;
    if (scrollDriven) {
      const target = scrollState.progress;
      shown.current = reducedMotion
        ? target
        : MathUtils.damp(shown.current, target, SCROLL_DAMPING, delta);
      if (Math.abs(shown.current - target) < SETTLED) shown.current = target;
      else moving = true;
      const p = shown.current;
      scrollState.explode = p;
      for (const part of rig.values()) {
        part.object.position
          .copy(part.base)
          .addScaledVector(part.offset, explodeAmount(part.name, p));
      }
      // Reduced motion: parts still separate (that is the content), but the watch doesn't swing around.
      if (!reducedMotion) pose = poseAt(p);
    }

    const tx = pose.x + pointer.current.y * PARALLAX;
    const ty = pose.y + pointer.current.x * PARALLAX;
    if (reducedMotion) {
      g.rotation.x = tx;
      g.rotation.y = ty;
      g.scale.setScalar(pose.s);
    } else {
      g.rotation.x = MathUtils.damp(g.rotation.x, tx, ROTATION_DAMPING, delta);
      g.rotation.y = MathUtils.damp(g.rotation.y, ty, ROTATION_DAMPING, delta);
      g.scale.setScalar(MathUtils.damp(g.scale.x, pose.s, ROTATION_DAMPING, delta));
      const off =
        Math.abs(g.rotation.x - tx) + Math.abs(g.rotation.y - ty) + Math.abs(g.scale.x - pose.s);
      if (off > SETTLED) moving = true;
    }
    if (moving) invalidate();
  });

  useEffect(() => {
    if (presentation.current) presentation.current.position.y = lift;
    invalidate();
  }, [lift, invalidate]);

  return (
    // Order "YXZ": tip the dial towards us first (X), then turn the whole
    // watch around the screen's vertical axis (Y), so 12 o'clock stays up.
    <group ref={presentation} rotation={[HERO_TILT_X, HERO_TURN_Y, 0, 'YXZ']}>
      <primitive object={scene} />
    </group>
  );
}

// Start downloading the model as soon as this module is imported.
useGLTF.preload(WATCH_MODEL_URL, false, true, reportDownloadProgress);
