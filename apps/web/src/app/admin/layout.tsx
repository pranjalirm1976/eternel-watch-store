import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { SiteHeader } from '@/components/SiteHeader';
import { requireUser } from '@/lib/server-auth';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

async function AdminOnly({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/admin');
  if (user.role !== 'ADMIN') redirect('/');
  return children;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto w-full max-w-2xl px-6 py-16">Checking access…</p>}>
        <AdminOnly>{children}</AdminOnly>
      </Suspense>
    </>
  );
}
