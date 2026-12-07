'use client';

import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { STORE_NAME } from '@/config/store';

const link = 'cursor-pointer text-mist transition-colors hover:text-gold';

export function AdminHeader() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex min-h-16 w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 text-[13px]">
        <Link href="/admin" className="font-display text-lg tracking-luxe text-ivory uppercase">
          {STORE_NAME}
        </Link>
        <span className="kicker mr-auto">Admin</span>
        <Link href="/" className={link}>
          View shop
        </Link>
        {user && (
          <>
            <Link href="/account" className={link}>
              {user.name}
            </Link>
            <button type="button" className={link} onClick={() => void logout()}>
              Log out
            </button>
          </>
        )}
      </div>
    </header>
  );
}
