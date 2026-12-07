'use client';

import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { WatchModel } from './WatchModel';
import { StudioLighting } from './StudioLighting';
import { ResponsiveCamera } from './ResponsiveCamera';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import type { WatchRig } from '@/lib/watch-rig';

interface WatchCanvasProps {
  /** true on the /viewer page and the product page: drag to orbit, scroll/pinch to zoom. */
  interactive?: boolean;
  /** Wheel and pinch zoom. Off on the product page, where the wheel must scroll the page. */
  zoom?: boolean;
  /** How far back the camera stands: 1 is the story's and the inspector's framing. */
  standBack?: number;
  /** false stops all rendering, e.g. while the canvas is scrolled out of view. */
  active?: boolean;
  /** Called once the GLB is loaded and all parts are mapped by name. */
  onReady?: (rig: WatchRig) => void;
}

/**
 * The WebGL canvas. Loaded only in the browser (see WatchStage / ViewerApp).
 */
export default function WatchCanvas({
  interactive = false,
  zoom = true,
  standBack,
  active = true,
  onReady,
}: WatchCanvasProps) {
  const reducedMotion = usePrefersReducedMotion();
  // Sharp on retina, but never more than 2× pixels (big GPU saving on phones).
  const [dpr, setDpr] = useState<[number, number]>([1, 2]);

  return (
    <Canvas
      // Frames are drawn on demand only: when the visitor scrolls, moves the
      // pointer or drags, or while a part is still moving (OrbitControls, the
      // parts panel, the scroll story and WatchModel's smoothing all call
      // invalidate). An idle page costs no GPU work.
      frameloop={active ? 'demand' : 'never'}
      // On "/" the canvas is pure backdrop: touches and clicks pass straight
      // through to the page, so a swipe over the watch scrolls natively.
      // (The pointer parallax listens on window.) /viewer needs pointer input.
      style={interactive ? undefined : { pointerEvents: 'none' }}
      dpr={dpr}
      camera={{ fov: 24, position: [0, 0, 0.3], near: 0.005, far: 3 }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
        outputColorSpace: SRGBColorSpace,
      }}
    >
      <color attach="background" args={['#080A0D']} />
      {/* If the device can't hold its frame rate, drop to 1× pixels; restore when it recovers. */}
      <PerformanceMonitor onDecline={() => setDpr([1, 1])} onIncline={() => setDpr([1, 2])} />
      <ResponsiveCamera standBack={standBack} reducedMotion={reducedMotion} />
      <StudioLighting />
      <Suspense fallback={null}>
        <WatchModel
          reducedMotion={reducedMotion || interactive}
          scrollDriven={!interactive}
          onReady={onReady}
        />
      </Suspense>
      {interactive && (
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={zoom}
          enableDamping
          dampingFactor={0.08}
          minDistance={0.12}
          maxDistance={0.6}
        />
      )}
    </Canvas>
  );
}
