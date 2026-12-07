'use client';

import { useState } from 'react';
import { invalidate } from '@react-three/fiber';
import { moveAllParts, movePart } from '@/lib/move-parts';
import type { WatchRig, WatchPart } from '@/lib/watch-rig';
import type { WatchPartName } from '@/lib/watch-parts';

/**
 * Proof that every component is independently controllable.
 * Each row is one Blender object, found by name in the loaded GLB.
 *  - "Lift" tweens that ONE part with GSAP to its exploded offset and back.
 *  - The eye hides/shows that ONE part.
 * Scroll-driven motion (stage 3) uses exactly these same handles.
 */
export function PartsPanel({ rig }: { rig: WatchRig }) {
  const parts = [...rig.values()].sort((a, b) => a.order - b.order);
  const [hidden, setHidden] = useState<Set<WatchPartName>>(new Set());
  const [lifted, setLifted] = useState<Set<WatchPartName>>(new Set());
  // Open by default on desktop; collapsed on phones so the watch stays visible.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches);

  const toggleHidden = (part: WatchPart) => {
    const next = new Set(hidden);
    if (next.has(part.name)) next.delete(part.name);
    else next.add(part.name);
    part.object.visible = !next.has(part.name);
    invalidate(); // the viewer renders on demand: draw the change
    setHidden(next);
  };

  const toggleLift = (part: WatchPart) => {
    const next = new Set(lifted);
    const up = !next.has(part.name);
    if (up) next.add(part.name);
    else next.delete(part.name);
    movePart(part, up);
    setLifted(next);
  };

  const liftAll = (up: boolean) => {
    moveAllParts(parts, up);
    setLifted(up ? new Set(parts.map((p) => p.name)) : new Set());
  };

  return (
    <aside
      className="absolute bottom-0 left-0 right-0 max-h-[45svh] overflow-hidden border-t border-line bg-ink/85 backdrop-blur-md md:bottom-auto md:left-auto md:right-6 md:top-24 md:max-h-[calc(100svh-8rem-var(--notice))] md:w-80 md:border md:border-line"
      data-lenis-prevent
      aria-label="Watch components"
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="text-[11px] uppercase tracking-[0.24em] text-gold">
          Components found: <span data-testid="part-count">{parts.length}</span> / 19
        </span>
        <span className="text-mist">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <>
          <div className="flex gap-2 px-4 pb-3">
            <button
              type="button"
              onClick={() => liftAll(true)}
              className="h-9 flex-1 border border-gold/60 text-xs text-gold hover:bg-gold hover:text-ink"
            >
              Lift all
            </button>
            <button
              type="button"
              onClick={() => liftAll(false)}
              className="h-9 flex-1 border border-line text-xs text-mist hover:text-ivory"
            >
              Reassemble
            </button>
          </div>
          <ul
            className="max-h-[calc(45svh-7rem)] overflow-y-auto pb-2 md:max-h-[calc(100svh-16rem-var(--notice))]"
            data-lenis-prevent
          >
            {parts.map((part) => (
              <li
                key={part.name}
                data-part={part.name}
                className="flex items-center gap-2 border-t border-line px-4 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm ${hidden.has(part.name) ? 'text-mist line-through' : 'text-ivory'}`}
                  >
                    {part.label}
                  </p>
                  <p className="truncate font-mono text-[11px] text-mist">{part.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleLift(part)}
                  className={`h-8 w-14 border text-[11px] ${lifted.has(part.name) ? 'border-gold bg-gold text-ink' : 'border-line text-mist hover:text-ivory'}`}
                  aria-pressed={lifted.has(part.name)}
                >
                  Lift
                </button>
                <button
                  type="button"
                  onClick={() => toggleHidden(part)}
                  className="h-8 w-14 border border-line text-[11px] text-mist hover:text-ivory"
                  aria-pressed={hidden.has(part.name)}
                >
                  {hidden.has(part.name) ? 'Show' : 'Hide'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}
