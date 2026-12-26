import type { Metadata, Viewport } from 'next';
import './globals.css';
import TabBar from '@/components/TabBar';

export const metadata: Metadata = {
  title: 'Fridge Tracker',
  description: 'Cut food waste: know what you have, what to eat first, and what not to buy again.',
  icons: [{ url: '/icon.svg' }],
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Fridge' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#16a34a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <main className="mx-auto max-w-md px-3 pb-24">{children}</main>
        <TabBar />
      </body>
    </html>
  );
}
