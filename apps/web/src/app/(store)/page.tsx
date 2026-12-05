import Link from 'next/link';
import { Suspense } from 'react';
import { ApiStatus, ApiStatusSkeleton } from '@/components/ApiStatus';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".
// It lets all storefront pages share a layout (header, footer) in later phases.

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Storefront</h1>
      <p className="opacity-80">
        Phase 1 foundation is running. Products, cart and checkout arrive in later phases.
      </p>

      <Suspense fallback={<ApiStatusSkeleton />}>
        <ApiStatus />
      </Suspense>

      <Link href="/admin" className="text-sm underline underline-offset-4">
        Go to admin panel →
      </Link>
    </main>
  );
}
