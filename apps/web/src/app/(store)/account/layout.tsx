import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NavTabs } from '@/components/ui/NavTabs';
import { requireUser } from '@/lib/server-auth';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

const LINKS = [
  ['Profile', '/account'],
  ['Orders', '/account/orders'],
  ['Addresses', '/account/addresses'],
  ['Wishlist', '/account/wishlist'],
] as const;

async function SignedIn({ children }: { children: React.ReactNode }) {
  await requireUser('/account');
  return children;
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-5 pt-8 pb-20 md:pt-12 md:pb-28">
      <NavTabs label="My account" links={LINKS} />
      <Suspense fallback={<p>Loading…</p>}>
        <SignedIn>{children}</SignedIn>
      </Suspense>
    </div>
  );
}
