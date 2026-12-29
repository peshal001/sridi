import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

export const metadata: Metadata = {
  title: {
    default: 'Sridi | Real Estate Management System',
    template: '%s | Sridi Real Estate',
  },
  description:
    'Discover houses and land across Nepal on Sridi. A transparent property marketplace connecting buyers and sellers directly.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#104230',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col font-sans">
        <Providers>
          <SiteHeader />
          <main className="min-h-[60vh] flex-1">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
