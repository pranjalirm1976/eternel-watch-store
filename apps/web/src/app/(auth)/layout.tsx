import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StoreShell } from '@/components/store/StoreShell';
import { WATCH_STILL_URL } from '@/lib/watch-parts';

// Emailed links carry a secret token in the URL; never leak it to other sites.
export const metadata: Metadata = { referrer: 'no-referrer', robots: { index: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreShell>
      <div className="grid flex-1 lg:grid-cols-2">
        <div className="hidden items-center justify-center border-r border-line lg:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={WATCH_STILL_URL} alt="" className="max-h-[70vh] w-full object-contain" />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-col px-5 py-16 md:py-24">
          {/* Suspense is required because these pages read the URL's query string. */}
          <Suspense>{children}</Suspense>
        </div>
      </div>
    </StoreShell>
  );
}
