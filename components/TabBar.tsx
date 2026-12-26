'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/', label: 'Eat First', icon: '🍽️' },
  { href: '/items', label: 'All Items', icon: '📋' },
  { href: '/add', label: 'Add', icon: '➕' },
];

export default function TabBar() {
  const pathname = usePathname();

  if (pathname === '/login' || pathname.startsWith('/auth/')) {
    return null;
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-md">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs ${
              pathname === tab.href
                ? 'font-semibold text-green-700 dark:text-green-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="text-2xl leading-none">{tab.icon}</span>
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
