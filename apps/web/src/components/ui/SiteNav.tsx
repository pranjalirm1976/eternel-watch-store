import Link from 'next/link';

/**
 * Minimal top bar of the full-screen inspector: the ÉTERNEL wordmark on the
 * left, and a link back to the scroll story on the right. ("/" uses the shop's Header.)
 * The bar itself ignores pointer events, so it never blocks scrolling or
 * dragging the watch; only the two links are clickable.
 */
export function SiteNav() {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-4 md:px-12 md:py-5">
      <Link
        href="/"
        aria-label="ÉTERNEL, scroll story"
        className="pointer-events-auto py-2 font-display text-lg tracking-[var(--tracking-luxe)] text-ivory"
      >
        ÉTERNEL
      </Link>
      <nav aria-label="Site">
        <Link
          href="/"
          data-nav-toggle
          className="pointer-events-auto inline-flex items-center gap-2 border-b border-transparent py-2 text-[11px] uppercase tracking-[var(--tracking-luxe)] text-mist transition-colors duration-300 hover:border-gold/60 hover:text-gold focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          Scroll Story
          <span aria-hidden className="text-gold">
            →
          </span>
        </Link>
      </nav>
    </header>
  );
}
