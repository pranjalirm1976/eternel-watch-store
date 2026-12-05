import { Suspense } from 'react';
import { ApiStatus, ApiStatusSkeleton } from '@/components/ApiStatus';

// (store) is a "route group": the folder name is NOT part of the URL, so this is "/".

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Storefront</h1>
      <p className="opacity-80">Accounts are ready. Products arrive in the next phase.</p>

      <Suspense fallback={<ApiStatusSkeleton />}>
        <ApiStatus />
      </Suspense>
    </main>
  );
}
