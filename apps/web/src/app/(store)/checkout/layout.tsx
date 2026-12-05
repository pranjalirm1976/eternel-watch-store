import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requireUser } from '@/lib/server-auth';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

async function SignedIn({ children }: { children: React.ReactNode }) {
  await requireUser('/checkout');
  return children;
}

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="mx-auto w-full max-w-2xl px-6 py-10">Loading…</p>}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}
