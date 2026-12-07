import type { Metadata } from 'next';
import { Bodoni_Moda, Geist_Mono, Manrope } from 'next/font/google';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { CartProvider } from '@/components/cart/CartProvider';
import { STORE_NAME, TAGLINE } from '@/config/store';
import { SITE_URL } from '@/lib/config';
import './globals.css';

/** Headings and the wordmark. */
const bodoni = Bodoni_Moda({
  variable: '--font-bodoni',
  subsets: ['latin'],
  weight: ['400', '500'],
});

/** Everything else. */
const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  weight: ['300', '400', '500'],
});

/** Part names in the 3D inspector. */
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: STORE_NAME, template: `%s · ${STORE_NAME}` },
  description: `${STORE_NAME}. ${TAGLINE}`,
  openGraph: { siteName: STORE_NAME, locale: 'en_IN', type: 'website' },
};

/** Root layout shared by the storefront AND the admin panel. */
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en-IN"
      className={`${bodoni.variable} ${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          <CartProvider>{children}</CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
