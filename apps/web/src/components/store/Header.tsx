'use client';

import Form from 'next/form';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { useBagDrawer } from './bag/BagDrawer';
import { NAV_LINKS, STORE_NAME } from '@/config/store';
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from './icons';

const iconButton =
  'relative flex h-11 w-11 cursor-pointer items-center justify-center text-warm-white/80 transition-colors hover:text-champagne';

/** Closes a popup on Escape or on a click outside it. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open, close]);
  return ref;
}

const COMING_SOON = ['About', 'Contact'];

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname.startsWith(href);

/** The navbar reads the page address, so it waits inside Suspense; this plain bar shows first. */
export function Header() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 border-b border-transparent bg-ink-black/85">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center px-5 md:px-14">
            <Link href="/" className="text-[15px] tracking-[0.32em] text-champagne uppercase">
              {STORE_NAME}
            </Link>
          </div>
        </header>
      }
    >
      <Navbar />
    </Suspense>
  );
}

function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const drawer = useBagDrawer();
  const [scrolled, setScrolled] = useState(false);
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState<'account' | 'mobile' | null>(null);
  const [lastPath, setLastPath] = useState(pathname);
  const close = () => setMenu(null);
  const accountRef = useDismiss(menu === 'account', close);
  const count = cart?.itemCount ?? 0;
  const checkout = pathname.startsWith('/checkout');
  // The homepage navbar sits inside the showroom hero, as in the mockup.
  const home = pathname === '/';
  const overHero = home && !scrolled && menu === null && !searching;

  // Opening another page closes any open menu.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenu(null);
    setSearching(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const accountLinks: [string, string][] = user
    ? [
        ['My account', '/account'],
        ['Orders', '/account/orders'],
        ['Wishlist', '/account/wishlist'],
        ...(user.role === 'ADMIN' ? ([['Admin', '/admin']] as [string, string][]) : []),
      ]
    : [
        ['Log in', `/login?next=${encodeURIComponent(pathname)}`],
        ['Sign up', '/signup'],
      ];

  const bag = (
    <button
      type="button"
      onClick={() => {
        setMenu(null);
        drawer?.show();
      }}
      className={iconButton}
      aria-label={`Bag, ${count} items`}
      aria-haspopup="dialog"
    >
      <BagIcon />
      {count > 0 && (
        <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-medium text-ink-black">
          {count}
        </span>
      )}
    </button>
  );

  return (
    <header
      className={`sticky top-0 z-40 transition-colors ${
        overHero ? 'bg-transparent' : 'bg-ink-black/85 backdrop-blur-md'
      } ${scrolled ? 'border-b border-line' : 'border-b border-transparent'}`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-5 md:px-14">
        {!checkout && (
          <button
            type="button"
            className={`${iconButton} -ml-3 md:hidden`}
            aria-label="Menu"
            aria-expanded={menu === 'mobile'}
            onClick={() => setMenu(menu === 'mobile' ? null : 'mobile')}
          >
            {menu === 'mobile' ? <CloseIcon /> : <MenuIcon />}
          </button>
        )}

        <Link
          href="/"
          className={`mr-auto text-[15px] uppercase md:mr-0 ${
            home
              ? 'font-light tracking-[0.42em] text-warm-white'
              : 'font-normal tracking-[0.32em] text-champagne'
          }`}
        >
          {STORE_NAME}
        </Link>

        {!checkout && (
          <nav aria-label="Main" className="mx-auto hidden gap-10 text-sm md:flex">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(pathname, l.href) ? 'page' : undefined}
                className={
                  home
                    ? 'text-warm-white/80 transition-colors hover:text-warm-white aria-[current=page]:font-semibold aria-[current=page]:text-warm-white'
                    : 'text-mute transition-colors hover:text-warm-white aria-[current=page]:text-champagne'
                }
              >
                {l.label}
              </Link>
            ))}
            {/* In the mockup; not links until their pages have text. */}
            {home &&
              COMING_SOON.map((label) => (
                <span key={label} title="Coming soon" className="cursor-default text-warm-white/80">
                  {label}
                  <span className="sr-only"> (coming soon)</span>
                </span>
              ))}
          </nav>
        )}

        <div className="flex items-center">
          {!checkout && (
            <>
              <button
                type="button"
                className={`${iconButton} hidden md:flex`}
                aria-label="Search"
                aria-expanded={searching}
                onClick={() => setSearching(!searching)}
              >
                <SearchIcon />
              </button>
              <Link
                href="/account/wishlist"
                className={`${iconButton} hidden md:flex`}
                aria-label="Wishlist"
              >
                <HeartIcon />
              </Link>
              <div ref={accountRef} className="relative hidden md:block">
                <button
                  type="button"
                  className={iconButton}
                  aria-label="Account"
                  aria-expanded={menu === 'account'}
                  onClick={() => setMenu(menu === 'account' ? null : 'account')}
                >
                  <UserIcon />
                </button>
                {menu === 'account' && (
                  <MenuPanel className="absolute top-12 right-0 w-48">
                    {user && <p className="px-4 pt-3 pb-1 text-xs text-mute">{user.name}</p>}
                    <MenuLinks links={accountLinks} />
                    {user && <LogoutButton onClick={() => void logout()} />}
                  </MenuPanel>
                )}
              </div>
            </>
          )}
          {bag}
        </div>
      </div>

      {searching && !checkout && <SearchBar />}

      {menu === 'mobile' && !checkout && (
        <MenuPanel className="mx-5 mb-4 md:hidden">
          <SearchBar inline />
          <MenuLinks links={NAV_LINKS.map((l) => [l.label, l.href])} />
          <div className="border-t border-line" />
          <MenuLinks links={accountLinks} />
          {user && <LogoutButton onClick={() => void logout()} />}
        </MenuPanel>
      )}
    </header>
  );
}

function MenuPanel({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col border border-line bg-ink-raised py-2 text-sm ${className}`}>
      {children}
    </div>
  );
}

function MenuLinks({ links }: { links: [string, string][] }) {
  return links.map(([label, href]) => (
    <Link
      key={href}
      href={href}
      className="px-4 py-2.5 text-warm-white/85 transition-colors hover:bg-white/5 hover:text-champagne"
    >
      {label}
    </Link>
  ));
}

function LogoutButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="cursor-pointer px-4 py-2.5 text-left text-warm-white/85 transition-colors hover:bg-white/5 hover:text-champagne"
      onClick={onClick}
    >
      Log out
    </button>
  );
}

function SearchBar({ inline = false }: { inline?: boolean }) {
  return (
    <Form
      action="/products"
      role="search"
      className={inline ? 'px-4 pt-2 pb-3' : 'mx-auto max-w-[1440px] px-5 pb-4 md:px-14'}
    >
      <input
        type="search"
        name="q"
        maxLength={80}
        // Opened on purpose by the shopper, so jumping straight to it helps.
        autoFocus={!inline}
        placeholder="Search products"
        aria-label="Search products"
        className="w-full border border-line-strong bg-ink-raised px-4 py-2.5 text-sm text-warm-white placeholder:text-mute"
      />
    </Form>
  );
}
