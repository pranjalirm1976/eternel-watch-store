import type { ReactNode } from 'react';
import { BagDrawerProvider } from './bag/BagDrawer';
import { DemoNotice } from './DemoNotice';
import { Footer } from './Footer';
import { Header } from './Header';

/** What surrounds every shop page: demo line, navbar, cart drawer and footer. */
export function StoreShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <BagDrawerProvider>
        <DemoNotice />
        <Header />
        {children}
        <Footer />
      </BagDrawerProvider>
    </div>
  );
}
