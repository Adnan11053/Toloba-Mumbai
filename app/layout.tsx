import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';

const sans = Geist({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'Toloba Mumbai',
  description: 'Mohalla lawazam records',
  applicationName: 'Toloba Mumbai',
  appleWebApp: { capable: true, title: 'Toloba', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f5f5f2',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
