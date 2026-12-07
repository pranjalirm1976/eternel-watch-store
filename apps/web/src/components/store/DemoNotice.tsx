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
      className="relative z-50 flex h-9 items-center justify-center gap-1 overflow-hidden bg-gold px-4 text-[13px] font-medium whitespace-nowrap text-ink-black"
    >
      <strong className="font-semibold">Demo Store.</strong>
      <span className="hidden sm:inline">Sample watches and prices.</span>
      <span>No payment, nothing is shipped.</span>
    </aside>
  );
}

/** Shown above every storefront page while the API runs with DEMO_MODE=true. */
export const DemoNotice = () => (
  <Suspense>
    <Notice />
  </Suspense>
);
