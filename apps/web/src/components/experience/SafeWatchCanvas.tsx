'use client';

import dynamic from 'next/dynamic';
import {
  Component,
  useEffect,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { modelDownload } from '@/lib/load-progress';
import { WATCH_STILL_URL } from '@/lib/watch-parts';

/**
 * Three.js needs `window`, so the canvas is loaded only in the browser
 * (`ssr: false`) and in its own JavaScript chunk.
 */
const WatchCanvas = dynamic(() => import('./WatchCanvas'), { ssr: false });

let supported: boolean | undefined;

/** False without WebGL 2, or when the visitor's browser is set to save data. */
function canShow3D() {
  if (supported !== undefined) return supported;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  const gl = connection?.saveData ? null : document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow only a few at once
  return (supported = Boolean(gl));
}
const never = () => () => {};

/** A picture of the same watch, for devices that can't show it in 3D. */
function StillWatch() {
  useEffect(() => modelDownload.giveUp(), []); // lifts the loading veil
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={WATCH_STILL_URL}
      alt=""
      data-watch-still
      className="h-full w-full bg-ink object-contain"
    />
  );
}

/** If the model or WebGL fails, the page goes on with the picture instead of an error. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <StillWatch /> : this.props.children;
  }
}

export function SafeWatchCanvas(props: ComponentProps<typeof WatchCanvas>) {
  const show3D = useSyncExternalStore(never, canShow3D, () => true);
  if (!show3D) return <StillWatch />;
  return (
    <SceneBoundary>
      <WatchCanvas {...props} />
    </SceneBoundary>
  );
}
