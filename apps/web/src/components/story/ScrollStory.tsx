'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { invalidate } from '@react-three/fiber';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap';
import { scrollState } from '@/lib/scroll-progress';
import { STORY, type StoryBeat } from '@/content/story';
import { WatchStage } from '@/components/experience/WatchStage';

/** Seconds of the 0–1 timeline a beat takes to fade in or out (as a share of the scroll). */
const FADE = 0.035;

/**
 * Stage 3: the scroll story on "/".
 *
 * A 600vh section holds a sticky, full-screen stage. One ScrollTrigger spans the
 * section and does two jobs:
 *  - writes its 0–1 progress into `scrollState`, which WatchModel reads each
 *    frame to explode, rotate and reassemble the watch (then wakes the
 *    on-demand canvas with `invalidate()`);
 *  - scrubs a timeline that fades the five copy beats in and out at their
 *    scroll windows (content/story.ts).
 */
export function ScrollStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const sync = (self: ScrollTrigger) => {
        scrollState.progress = self.progress;
        scrollState.section = currentBeat(self.progress);
        invalidate();
      };

      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference)',
          reduce: '(prefers-reduced-motion: reduce)',
        },
        (ctx) => {
          const reduce = Boolean(ctx.conditions?.reduce);
          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: root.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: true, // text follows the scroll position exactly (Lenis smooths it)
              onUpdate: sync,
              onRefresh: sync, // e.g. reload part-way down the page
            },
          });
          tl.to({}, { duration: 1 }, 0); // timeline length = 1 = whole section

          for (const beat of STORY) {
            const el = root.current?.querySelector<HTMLElement>(`[data-beat="${beat.id}"]`);
            if (!el) continue;
            const shift = reduce ? 0 : 28;
            if (beat.from > 0) {
              tl.fromTo(
                el,
                { autoAlpha: 0, y: shift },
                { autoAlpha: 1, y: 0, duration: FADE, ease: 'power2.out' },
                beat.from,
              );
            }
            if (beat.to < 1) {
              tl.to(
                el,
                { autoAlpha: 0, y: -shift * 0.75, duration: FADE, ease: 'power2.in' },
                beat.to - FADE,
              );
            }
          }
          // "Scroll" cue: gone as soon as the story starts moving.
          tl.to('[data-scroll-cue]', { autoAlpha: 0, duration: 0.03 }, 0.01);
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      className="eternel relative h-[600vh]"
      aria-label="The ÉTERNEL Chronograph X, part by part"
    >
      {/* lvh: the stage doesn't resize (and re-render) when a phone's toolbar slides away. */}
      <div className="sticky top-0 h-[100lvh] w-full overflow-hidden">
        <WatchStage />

        {/* Text layer: sized to the small viewport so nothing hides behind phone toolbars. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[100svh]">
          {STORY.map((beat, i) => (
            <Beat key={beat.id} beat={beat} initiallyVisible={i === 0} />
          ))}
          <p
            data-scroll-cue
            className="absolute inset-x-0 bottom-8 hidden text-center text-[11px] uppercase tracking-[var(--tracking-luxe)] text-mist md:block"
          >
            Scroll to explore
          </p>
        </div>
      </div>
    </section>
  );
}

function currentBeat(p: number) {
  const i = STORY.findIndex((b) => p >= b.from && p <= b.to);
  return Math.max(0, i);
}

const SIDE: Record<StoryBeat['side'], string> = {
  // Phones: every beat sits along the bottom over a soft fade, below the watch.
  // From 768 px: beats sit in the dark space left or right of the watch.
  left: 'md:inset-y-0 md:left-0 md:right-auto md:w-[min(26rem,34vw)] md:justify-center md:pl-12 lg:pl-20',
  right:
    'md:inset-y-0 md:right-0 md:left-auto md:w-[min(26rem,34vw)] md:justify-center md:pr-12 lg:pr-20 md:text-right md:items-end',
  center: 'md:items-center md:text-center md:pb-20',
};

/** The CTA button lines up with its beat's text from 768 px. */
const CTA_ALIGN: Record<StoryBeat['side'], string> = {
  left: 'md:self-start',
  right: 'md:self-end',
  center: 'md:self-center',
};

function Beat({ beat, initiallyVisible }: { beat: StoryBeat; initiallyVisible: boolean }) {
  const Heading = initiallyVisible ? 'h1' : 'h2'; // the first beat is the page title
  return (
    <article
      data-beat={beat.id}
      // Beats after the first start hidden; GSAP owns their visibility from here.
      style={initiallyVisible ? undefined : { opacity: 0, visibility: 'hidden' }}
      className={`absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-ink via-ink/80 to-transparent px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-24 md:bg-none md:pt-0 ${SIDE[beat.side]}`}
    >
      <p className="mb-4 text-[11px] uppercase tracking-[var(--tracking-luxe)] text-gold">
        {beat.kicker}
      </p>
      <Heading className="font-display text-[1.9rem] leading-[1.08] text-balance text-ivory md:text-[2.6rem] lg:text-5xl">
        {beat.headline}
      </Heading>
      {beat.detail && (
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-mist md:text-base">
          {beat.detail}
        </p>
      )}
      {beat.cta && (
        <Link
          href={beat.cta.href}
          className={`pointer-events-auto mt-8 inline-flex h-12 items-center self-start whitespace-nowrap border border-gold/70 px-6 text-xs uppercase tracking-[0.24em] text-gold transition-colors duration-300 hover:bg-gold hover:text-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gold ${CTA_ALIGN[beat.side]}`}
        >
          {beat.cta.label}
        </Link>
      )}
      {beat.shopCta && (
        // A plain link: Lenis glides there, and without it the browser jumps.
        <a
          href="#shop"
          className={`pointer-events-auto mt-4 inline-flex h-12 items-center self-start whitespace-nowrap bg-gold px-6 text-xs uppercase tracking-[0.24em] text-ink transition-colors duration-300 hover:bg-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gold ${CTA_ALIGN[beat.side]}`}
        >
          {beat.shopCta}
        </a>
      )}
    </article>
  );
}
