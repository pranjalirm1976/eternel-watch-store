'use client';

import { useEffect, useRef, useState } from 'react';
import { SafeWatchCanvas } from './SafeWatchCanvas';

/**
 * Fills its parent: on "/" that is the sticky full-screen stage of ScrollStory.
 * Nothing is drawn once the shop below has scrolled it out of view.
 */
export function WatchStage() {
  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={stage}
      id="watch-stage"
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0"
    >
      <SafeWatchCanvas active={active} />
    </div>
  );
}
