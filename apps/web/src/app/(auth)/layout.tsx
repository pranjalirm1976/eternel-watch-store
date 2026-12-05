import type { Metadata } from 'next';
import { Suspense } from 'react';

// Emailed links carry a secret token in the URL; never leak it to other sites.
export const metadata: Metadata = { referrer: 'no-referrer' };

/** Suspense is required because these pages read the URL's query string. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="store">
      <Suspense>{children}</Suspense>
    </div>
  );
}
