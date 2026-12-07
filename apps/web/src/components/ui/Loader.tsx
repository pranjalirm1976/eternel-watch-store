'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useProgress } from '@react-three/drei';
import { modelDownload } from '@/lib/load-progress';

const MAX_WAIT_MS = 20_000;

/**
 * Full-screen loading veil. The bar follows the bytes of the GLB as they
 * download (0–99 %); it reaches 100 % only when three.js's loading manager
 * reports the model decoded and ready. Fades away once the watch is ready.
 */
export function Loader() {
  const { progress: managerProgress, active } = useProgress();
  const bytes = useSyncExternalStore(
    modelDownload.subscribe,
    modelDownload.getSnapshot,
    modelDownload.getServerSnapshot,
  );
  const ready = bytes.failed || (managerProgress >= 100 && !active);
  const progress = ready
    ? 100
    : bytes.total
      ? Math.min(99, (bytes.loaded / bytes.total) * 100)
      : managerProgress;
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (ready) {
      // A short hold so the first rendered frame is ready before the reveal.
      const t = setTimeout(() => setDone(true), 450);
      return () => clearTimeout(t);
    }
  }, [ready]);

  // A shop must never be stuck behind its veil: on a very slow connection, open anyway.
  useEffect(() => {
    const t = setTimeout(() => setDone(true), MAX_WAIT_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          key="loader"
          className="eternel fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } }}
          role="progressbar"
          aria-label="Loading the ÉTERNEL Chronograph X"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <span className="font-display text-xl tracking-[var(--tracking-luxe)] text-ivory">
            ÉTERNEL
          </span>
          <div className="mt-8 h-px w-40 overflow-hidden bg-hairline">
            <div
              className="h-full origin-left bg-gold transition-transform duration-300 ease-[var(--ease-luxe)]"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
          <span className="mt-4 text-[11px] tabular-nums tracking-[var(--tracking-luxe)] text-mist">
            {String(Math.round(progress)).padStart(3, '0')}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
