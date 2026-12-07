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
      className="relative z-50 bg-gold px-5 py-2 text-center text-[13px] leading-snug font-medium text-ink-black"
    >
      <strong className="font-semibold">Demo Store.</strong> Sample watches and prices. No payment
      is taken and nothing is shipped.
    </aside>
  );
}

/** Shown above every storefront page while the API runs with DEMO_MODE=true. */
export const DemoNotice = () => (
  <Suspense>
    <Notice />
  </Suspense>
);
