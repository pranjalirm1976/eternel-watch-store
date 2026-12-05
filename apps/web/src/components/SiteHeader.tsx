'use client';

import Form from 'next/form';
import Link from 'next/link';
import { useAuth } from './auth/AuthProvider';
import { useCart } from './cart/CartProvider';

export function SiteHeader() {
  const { user, logout } = useAuth();
  const { cart } = useCart();

  return (
    <header className="border-b border-black/10 dark:border-white/15">
      <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-5 px-6 py-3 text-sm">
        <Link href="/" className="mr-auto font-semibold">
          Store
        </Link>
        <Form action="/products" role="search">
          <input
            type="search"
            name="q"
            maxLength={80}
            placeholder="Search products"
            aria-label="Search products"
            className="w-44 rounded-md border border-black/20 bg-transparent px-3 py-1.5 dark:border-white/25"
          />
        </Form>
        <Link href="/products">Products</Link>
        <Link href="/cart">Cart{cart && cart.itemCount > 0 ? ` (${cart.itemCount})` : ''}</Link>
        {user === null && (
          <>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Sign up</Link>
          </>
        )}
        {user && (
          <>
            {user.role === 'ADMIN' && <Link href="/admin">Admin</Link>}
            <Link href="/account/wishlist">Wishlist</Link>
            <Link href="/account">{user.name}</Link>
            <button type="button" className="cursor-pointer" onClick={() => void logout()}>
              Log out
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
