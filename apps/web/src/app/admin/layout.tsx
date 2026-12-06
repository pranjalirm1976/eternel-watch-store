import type { Metadata } from 'next';
import Link from 'next/link';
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
      <nav className="mx-auto flex w-full max-w-3xl gap-5 px-6 pt-6 text-sm underline underline-offset-4">
        <Link href="/admin">Overview</Link>
        <Link href="/admin/analytics">Sales</Link>
        <Link href="/admin/orders">Orders</Link>
        <Link href="/admin/returns">Returns</Link>
        <Link href="/admin/customers">Customers</Link>
        <Link href="/admin/products">Products</Link>
        <Link href="/admin/categories">Categories</Link>
        <Link href="/admin/collections">Collections</Link>
        <Link href="/admin/reviews">Reviews</Link>
        <Link href="/admin/coupons">Coupons</Link>
        <Link href="/admin/activity">Activity</Link>
      </nav>
      <Suspense fallback={<p className="mx-auto w-full max-w-2xl px-6 py-16">Checking access…</p>}>
        <AdminOnly>{children}</AdminOnly>
      </Suspense>
    </>
  );
}
