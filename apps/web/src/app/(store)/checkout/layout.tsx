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
    <Suspense fallback={<p className="page">Loading…</p>}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}
