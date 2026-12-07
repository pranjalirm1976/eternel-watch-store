import Link from 'next/link';
import { STORE_NAME, TAGLINE } from '@/config/store';

const LINKS = [
  ['Watches', '/products'],
  ['Cart', '/cart'],
  ['My account', '/account'],
  ['Orders', '/account/orders'],
] as const;

const POLICIES = [
  ['Contact us', '/contact'],
  ['Shipping', '/shipping-policy'],
  ['Returns and refunds', '/returns-policy'],
  ['Privacy', '/privacy'],
  ['Terms', '/terms'],
] as const;

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between md:px-14">
        <div className="flex flex-col gap-3">
          <Link
            href="/"
            className="font-display text-lg font-normal tracking-luxe text-champagne uppercase"
          >
            {STORE_NAME}
          </Link>
          <p className="font-heading text-xl text-warm-white/80 italic">{TAGLINE}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
          {LINKS.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-mute transition-colors hover:text-champagne"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-1 border-t border-line px-5 py-5 text-xs text-mute md:flex-row md:justify-between md:px-14">
        <nav aria-label="Policies" className="flex flex-wrap gap-x-5 gap-y-2">
          {POLICIES.map(([label, href]) => (
            <Link key={href} href={href} className="transition-colors hover:text-champagne">
              {label}
            </Link>
          ))}
        </nav>
        <span>© {STORE_NAME}</span>
      </div>
    </footer>
  );
}
