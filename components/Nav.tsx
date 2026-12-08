'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, Users, FileSpreadsheet, UserRound, ListChecks, MapPin } from 'lucide-react';

type Item = { href: string; label: string; short?: string; icon: React.ReactNode; match: (p: string) => boolean; mobile?: boolean };

const verify: Item = { href: '/admin', label: 'Verification', short: 'Verify', icon: <ShieldCheck />, match: (p) => p === '/admin' || p.startsWith('/admin/m/') };
const mine: Item = { href: '/incharge', label: 'My Mohalla', short: 'Mohalla', icon: <ListChecks />, match: (p) => p.startsWith('/incharge') };
const users: Item = { href: '/admin/users', label: 'Users', icon: <Users />, match: (p) => p.startsWith('/admin/users') };
const mohallas: Item = { href: '/admin/mohallas', label: 'Mohallas', icon: <MapPin />, match: (p) => p.startsWith('/admin/mohallas'), mobile: false };
const importer: Item = { href: '/admin/import', label: 'Import members', short: 'Import', icon: <FileSpreadsheet />, match: (p) => p.startsWith('/admin/import') };
const account: Item = { href: '/account', label: 'Account', icon: <UserRound />, match: (p) => p.startsWith('/account') };

export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const link = (i: Item) => (
    <Link key={i.href} href={i.href} className={i.match(path) ? 'active' : ''}>{i.icon}{i.label}</Link>
  );
  return (
    <>
      {isAdmin && (
        <>
          <div className="side-label">Review</div>
          <nav className="side-nav">{[verify, mine].map(link)}</nav>
          <div className="side-label">Manage</div>
          <nav className="side-nav">{[users, mohallas, importer].map(link)}</nav>
        </>
      )}
      {!isAdmin && <nav className="side-nav">{[mine, account].map(link)}</nav>}
    </>
  );
}

export function TabBar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = isAdmin ? [verify, mine, users, importer, account] : [mine, account];
  return (
    <nav className="tabbar">
      {items.filter((i) => i.mobile !== false).map((i) => (
        <Link key={i.href} href={i.href} className={i.match(path) ? 'active' : ''}>
          {i.icon}
          {i.short ?? i.label}
        </Link>
      ))}
    </nav>
  );
}
