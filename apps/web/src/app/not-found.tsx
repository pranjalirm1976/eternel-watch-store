import Link from 'next/link';
import { STORE_NAME } from '@/config/store';

/** For addresses outside the shop pages. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-6 py-24">
      <p className="text-sm tracking-[0.3em] uppercase">{STORE_NAME}</p>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <Link href="/" className="underline underline-offset-4">
        Go to the shop
      </Link>
    </main>
  );
}
