import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DemoNotice } from '@/components/store/DemoNotice';
import { Footer } from '@/components/store/Footer';
import { Header } from '@/components/store/Header';

// Emailed links carry a secret token in the URL; never leak it to other sites.
export const metadata: Metadata = { referrer: 'no-referrer', robots: { index: false } };

/** Suspense is required because these pages read the URL's query string. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="store">
      <DemoNotice />
      <Header />
      <Suspense>{children}</Suspense>
      <Footer />
    </div>
  );
}
