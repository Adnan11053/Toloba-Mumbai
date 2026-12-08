import Link from 'next/link';
import type { AppUser } from '@/lib/db';
import { TopNav, TabBar } from './Nav';

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join('');
}

export default function AppShell({ user, children }: { user: AppUser; children: React.ReactNode }) {
  const isAdmin = user.role === 'superadmin';
  return (
    <>
      <header className="header">
        <div className="header-inner">
          <Link href="/" className="brand">
            <span className="brand-mark">T</span>
            <span>Toloba Mumbai</span>
          </Link>
          <TopNav isAdmin={isAdmin} />
          <div className="header-user">
            <span className="name">{user.name}</span>
            <Link href="/account" className="avatar" title="Account">{initials(user.name)}</Link>
          </div>
        </div>
      </header>
      <main className="page">{children}</main>
      <TabBar isAdmin={isAdmin} />
    </>
  );
}
