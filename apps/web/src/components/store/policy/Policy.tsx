import { Suspense, type ReactNode } from 'react';
import type { StoreInfo } from '@shop/shared';
import { getStoreInfo } from '@/lib/catalog';

/** A policy page: title, then text that needs the shop's settings. */
export function Policy({
  title,
  children,
}: {
  title: string;
  children: (info: StoreInfo) => ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-6 py-14 leading-relaxed">
      <h1 className="text-4xl">{title}</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Body>{children}</Body>
      </Suspense>
    </main>
  );
}

async function Body({ children }: { children: (info: StoreInfo) => ReactNode }) {
  return <>{children(await getStoreInfo())}</>;
}

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

/** "Genze Fashion Pvt Ltd" or the shop name until the legal name is set. */
export const seller = (info: StoreInfo, fallback: string) => info.business.legalName ?? fallback;

export function ContactLine({ info }: { info: StoreInfo }) {
  const { email, phone } = info.business;
  if (!email && !phone) return <>through the contact page</>;
  return (
    <>
      {email && (
        <a href={`mailto:${email}`} className="underline underline-offset-4">
          {email}
        </a>
      )}
      {email && phone && ' or '}
      {phone && (
        <a href={`tel:${phone.replace(/\s/g, '')}`} className="underline underline-offset-4">
          {phone}
        </a>
      )}
    </>
  );
}
