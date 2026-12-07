'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { SafeWatchCanvas } from '@/components/experience/SafeWatchCanvas';
import { FLAGSHIP_SLUG } from '@/config/store';
import { Loader } from '@/components/ui/Loader';
import { SiteNav } from '@/components/ui/SiteNav';
import { PartsPanel } from './PartsPanel';
import type { WatchRig } from '@/lib/watch-rig';

export function ViewerApp() {
  const [rig, setRig] = useState<WatchRig | null>(null);
  const handleReady = useCallback((r: WatchRig) => setRig(r), []);

  return (
    <main className="fixed inset-x-0 top-(--notice) bottom-0 bg-ink text-ivory">
      <Loader />
      <div className="absolute inset-0 touch-none">
        <SafeWatchCanvas interactive onReady={handleReady} />
      </div>

      <SiteNav />
      {/* Page title and gesture hints, under the nav bar. */}
      <div className="pointer-events-none absolute left-5 top-16 md:left-12 md:top-20">
        <p className="text-[11px] uppercase tracking-[0.24em] text-gold">3D Inspector</p>
        <p className="mt-2 hidden text-xs leading-relaxed text-mist md:block">
          Drag to rotate
          <br />
          Scroll or pinch to zoom
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-mist md:hidden">
          Drag to rotate
          <br />
          Pinch to zoom
        </p>
        <Link
          href={`/products/${FLAGSHIP_SLUG}`}
          className="pointer-events-auto mt-3 inline-block border-b border-gold/60 py-1 text-xs text-gold transition-colors hover:text-ivory"
        >
          Price and details
        </Link>
      </div>

      {rig && <PartsPanel rig={rig} />}
    </main>
  );
}
