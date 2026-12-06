import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-6 py-24">
      <h1>Not found</h1>
      <p>This page or product isn&apos;t here. It may have sold out or moved.</p>
      <div className="flex gap-4">
        <Link href="/products" className="underline underline-offset-4">
          Browse the shop
        </Link>
        <Link href="/" className="underline underline-offset-4">
          Home
        </Link>
      </div>
    </main>
  );
}
