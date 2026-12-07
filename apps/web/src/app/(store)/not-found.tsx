import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page items-start gap-6">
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
