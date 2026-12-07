'use client';

/**
 * Byte-level download progress of the watch GLB.
 *
 * drei's `useProgress` counts *files* (loaded / total items). The site loads a
 * single GLB, so it can only ever report 0 % or 100 %. This store records the
 * real bytes received, reported by three.js's FileLoader while the GLB
 * downloads, so the loader bar fills as the model actually arrives.
 */
type Snapshot = { loaded: number; total: number; failed: boolean };

let snapshot: Snapshot = { loaded: 0, total: 0, failed: false };
const listeners = new Set<() => void>();

export const modelDownload = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => snapshot,
  getServerSnapshot: () => snapshot,
  /** No 3D on this device, or it failed to load: the loader should stop waiting. */
  giveUp() {
    snapshot = { ...snapshot, failed: true };
    listeners.forEach((l) => l());
  },
  report(event: ProgressEvent) {
    // Without Content-Length (e.g. a CDN that re-compresses on the fly) we can't
    // know the total; the loader then falls back to the file-count progress.
    if (!event.lengthComputable || !event.total) return;
    snapshot = { ...snapshot, loaded: event.loaded, total: event.total };
    listeners.forEach((l) => l());
  },
};

const WRAPPED = Symbol.for('eternel.reportsDownloadProgress');

/**
 * Passed to `useGLTF` as its `extendLoader` callback: wraps `loader.load` so
 * three.js's byte progress events also reach `modelDownload`.
 */
export function reportDownloadProgress(loader: { load: (...args: never[]) => unknown }) {
  // React Three Fiber reuses one loader instance across useGLTF/preload calls: wrap it once.
  const tagged = loader as unknown as Record<symbol, boolean>;
  if (tagged[WRAPPED]) return;
  tagged[WRAPPED] = true;
  type Load = (
    url: string,
    onLoad: unknown,
    onProgress?: (e: ProgressEvent) => void,
    onError?: unknown,
  ) => unknown;
  const original = loader.load.bind(loader) as unknown as Load;
  (loader as unknown as { load: Load }).load = (url, onLoad, onProgress, onError) =>
    original(
      url,
      onLoad,
      (e) => {
        modelDownload.report(e);
        onProgress?.(e);
      },
      onError,
    );
}
