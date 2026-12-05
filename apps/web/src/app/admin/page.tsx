import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ApiStatus, ApiStatusSkeleton } from '@/components/ApiStatus';

export const metadata: Metadata = { title: 'Admin' };

// The admin panel lives in the SAME Next.js app and calls the SAME API as the storefront.
// Phase 2 adds the role check: non-admins will be redirected away from /admin,
// and, more importantly, the API itself will reject their requests with 403.

export default function AdminHomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Admin panel</h1>
      <p className="opacity-80">
        Not protected yet. Login and the admin role check arrive in Phase 2.
      </p>

      <Suspense fallback={<ApiStatusSkeleton />}>
        <ApiStatus />
      </Suspense>

      <Link href="/" className="text-sm underline underline-offset-4">
        ← Back to store
      </Link>
    </main>
  );
}
