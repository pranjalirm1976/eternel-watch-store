'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SafeWatchCanvas } from '@/components/experience/SafeWatchCanvas';
import { moveAllParts } from '@/lib/move-parts';
import { WATCH_STILL_URL } from '@/lib/watch-parts';
import type { WatchRig } from '@/lib/watch-rig';

const control =
  'h-10 cursor-pointer border border-gold/60 bg-ink/70 px-4 text-xs text-gold transition-colors hover:bg-gold hover:text-ink';

/** The real 3D watch in place of the product photos. */
export function ProductViewer({ title }: { title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [rig, setRig] = useState<WatchRig | null>(null);
  const [apart, setApart] = useState(false);
  const [active, setActive] = useState(true);
  const onReady = useCallback((r: WatchRig) => setRig(r), []);

  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={box}
        data-product-viewer={rig ? 'ready' : 'loading'}
        className="relative aspect-[4/5] max-h-[calc(100svh-19.5rem)] min-h-80 w-full overflow-hidden border border-line bg-ink"
      >
        {/* Sideways drags turn the watch; up and down swipes still scroll the page. */}
        <div
          role="img"
          aria-label={`${title} in 3D`}
          className="absolute inset-0 cursor-grab active:cursor-grabbing [&_*]:touch-pan-y!"
        >
          <SafeWatchCanvas
            interactive
            zoom={false}
            // Far enough for the strap, and then for every part, to stay inside the box.
            standBack={apart ? 1.75 : 1.05}
            active={active}
            onReady={onReady}
          />
        </div>
        {/* The same watch as a picture until the model is ready. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={WATCH_STILL_URL}
          alt=""
          className={`pointer-events-none absolute inset-0 h-full w-full bg-ink object-contain transition-opacity duration-700 ${rig ? 'opacity-0' : 'opacity-100'}`}
        />
        {rig && (
          <p className="pointer-events-none absolute top-4 left-4 text-xs text-mist">
            Drag to rotate
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {rig && (
          <button
            type="button"
            className={control}
            onClick={() => {
              moveAllParts(
                [...rig.values()].sort((a, b) => a.order - b.order),
                !apart,
              );
              setApart(!apart);
            }}
          >
            {apart ? 'Put it back together' : 'Take it apart'}
          </button>
        )}
        <Link href="/viewer" className="text-sm text-gold underline underline-offset-4">
          Inspect all 19 parts
        </Link>
      </div>
    </div>
  );
}
