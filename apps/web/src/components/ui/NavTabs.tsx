'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

type Links = readonly (readonly [label: string, href: string])[];

const style =
  'shrink-0 border-b border-transparent py-3 text-[13px] text-mist transition-colors hover:text-ivory aria-[current=page]:border-gold aria-[current=page]:text-ivory';

function Tabs({ links, pathname }: { links: Links; pathname: string | null }) {
  // The longest match wins, so "/account/orders" does not also light up "/account".
  const current = links
    .map(([, href]) => href)
    .filter((href) => pathname === href || pathname?.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
  return links.map(([text, href]) => (
    <Link
      key={href}
      href={href}
      aria-current={href === current ? 'page' : undefined}
      className={style}
    >
      {text}
    </Link>
  ));
}

function Current({ links }: { links: Links }) {
  return <Tabs links={links} pathname={usePathname()} />;
}

/** A row of links to sibling pages. It scrolls sideways when it does not fit. */
export function NavTabs({ label, links }: { label: string; links: Links }) {
  return (
    <nav aria-label={label} className="flex gap-7 overflow-x-auto border-b border-line">
      {/* Reading the address must wait inside Suspense, so pages can still be prerendered. */}
      <Suspense fallback={<Tabs links={links} pathname={null} />}>
        <Current links={links} />
      </Suspense>
    </nav>
  );
}
