import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { DemoNotice } from '@/components/store/DemoNotice';
import { NavTabs } from '@/components/ui/NavTabs';
import { requireUser } from '@/lib/server-auth';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

const LINKS = [
  ['Overview', '/admin'],
  ['Sales', '/admin/analytics'],
  ['Orders', '/admin/orders'],
  ['Returns', '/admin/returns'],
  ['Customers', '/admin/customers'],
  ['Products', '/admin/products'],
  ['Categories', '/admin/categories'],
  ['Collections', '/admin/collections'],
  ['Reviews', '/admin/reviews'],
  ['Coupons', '/admin/coupons'],
  ['Activity', '/admin/activity'],
] as const;

async function AdminOnly({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/admin');
  if (user.role !== 'ADMIN') redirect('/');
  return children;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin flex min-h-dvh flex-1 flex-col">
      <DemoNotice />
      <AdminHeader />
      <div className="mx-auto w-full max-w-5xl px-5 pt-2">
        <NavTabs label="Admin" links={LINKS} />
      </div>
      <Suspense fallback={<p className="mx-auto w-full max-w-5xl px-5 py-10">Checking access…</p>}>
        <AdminOnly>{children}</AdminOnly>
      </Suspense>
    </div>
  );
}
