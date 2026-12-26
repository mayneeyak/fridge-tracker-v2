import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fridge Tracker',
  description: 'Track food and expiration dates',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = { themeColor: '#16a34a' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
