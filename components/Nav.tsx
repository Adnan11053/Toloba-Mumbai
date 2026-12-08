'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, Users, FileSpreadsheet, UserRound, ListChecks } from 'lucide-react';

type Item = { href: string; label: string; icon: React.ReactNode; match: (p: string) => boolean };

function items(isAdmin: boolean): Item[] {
  const mine: Item = { href: '/incharge', label: 'Mohalla', icon: <ListChecks />, match: (p) => p.startsWith('/incharge') };
  const account: Item = { href: '/account', label: 'Account', icon: <UserRound />, match: (p) => p.startsWith('/account') };
  if (!isAdmin) return [mine, account];
  return [
    { href: '/admin', label: 'Verify', icon: <ShieldCheck />, match: (p) => p === '/admin' || p.startsWith('/admin/m') || p.startsWith('/admin/mohallas') },
    mine,
    { href: '/admin/users', label: 'Users', icon: <Users />, match: (p) => p.startsWith('/admin/users') },
    { href: '/admin/import', label: 'Import', icon: <FileSpreadsheet />, match: (p) => p.startsWith('/admin/import') },
    account,
  ];
}

export function TopNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return (
    <nav className="topnav">
      {items(isAdmin).filter((i) => i.href !== '/account').map((i) => (
        <Link key={i.href} href={i.href} className={i.match(path) ? 'active' : ''}>{i.label}</Link>
      ))}
    </nav>
  );
}

export function TabBar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return (
    <nav className="tabbar">
      {items(isAdmin).map((i) => (
        <Link key={i.href} href={i.href} className={i.match(path) ? 'active' : ''}>
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
