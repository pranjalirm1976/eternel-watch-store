import { Suspense } from 'react';
import { getStoreInfo } from '@/lib/catalog';

async function Notice() {
  // The API decides (DEMO_MODE), so the notice always matches how checkout behaves. If it cannot
  // be reached there is nothing to buy either, so the page should still show.
  const demo = await getStoreInfo().then(
    (info) => info.demo,
    () => false,
  );
  if (!demo) return null;
  return (
    <aside
      aria-label="Demo store"
      // One line of fixed height: the homepage story is laid out around it (--notice in globals.css).
      data-demo-notice
      className="relative z-50 flex h-9 items-center justify-center gap-3 overflow-hidden border-b border-line bg-ink px-4 text-xs whitespace-nowrap text-ivory/75"
    >
      <strong className="text-[11px] font-medium tracking-[0.2em] text-gold uppercase">
        Demo Store
      </strong>
      <span>
        <span className="hidden sm:inline">Sample watches and prices. </span>No payment, nothing is
        shipped.
      </span>
    </aside>
  );
}

/** Shown above every page while the API runs with DEMO_MODE=true. */
export const DemoNotice = () => (
  <Suspense>
    <Notice />
  </Suspense>
);
