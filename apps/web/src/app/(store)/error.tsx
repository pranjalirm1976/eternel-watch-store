'use client';

import Link from 'next/link';

/** Shown when a shop page fails to load. The details stay in the server log, not on screen. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-6 py-24">
      <h1>Something went wrong</h1>
      <p>We couldn&apos;t load this page. Please try again in a moment.</p>
      {error.digest && <p className="text-sm opacity-70">Reference: {error.digest}</p>}
      <div className="flex gap-4">
        <button
          type="button"
          onClick={reset}
          className="cursor-pointer underline underline-offset-4"
        >
          Try again
        </button>
        <Link href="/" className="underline underline-offset-4">
          Home
        </Link>
      </div>
    </main>
  );
}
