import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requireUser } from '@/lib/server-auth';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

async function SignedIn({ children }: { children: React.ReactNode }) {
  await requireUser('/account');
  return children;
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav className="mx-auto flex w-full max-w-md gap-5 px-6 pt-6 text-sm underline underline-offset-4">
        <Link href="/account">Profile</Link>
        <Link href="/account/orders">Orders</Link>
        <Link href="/account/addresses">Addresses</Link>
        <Link href="/account/wishlist">Wishlist</Link>
      </nav>
      <Suspense fallback={<p className="mx-auto w-full max-w-md px-6 py-12">Loading…</p>}>
        <SignedIn>{children}</SignedIn>
      </Suspense>
    </>
  );
}
