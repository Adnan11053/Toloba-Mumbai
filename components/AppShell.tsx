import Link from 'next/link';
import type { AppUser } from '@/lib/db';
import { SideNav, TabBar } from './Nav';

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join('');
}

function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark">T</span>
      <span className="brand-text"><b>Toloba Mumbai</b><span>Lawazam records</span></span>
    </Link>
  );
}

export default function AppShell({ user, children }: { user: AppUser; children: React.ReactNode }) {
  const isAdmin = user.role === 'superadmin';
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <SideNav isAdmin={isAdmin} />
        <div className="side-foot">
          <Link href="/account" className="usercard">
            <span className="av">{initials(user.name)}</span>
            <span className="who"><b>{user.name}</b><span>{isAdmin ? 'Superadmin' : 'Incharge'} &middot; {user.its}</span></span>
          </Link>
        </div>
      </aside>
      <div className="main">
        <header className="mtop">
          <Brand />
          <Link href="/account" className="av" title="Account">{initials(user.name)}</Link>
        </header>
        <main className="page">{children}</main>
      </div>
      <TabBar isAdmin={isAdmin} />
    </div>
  );
}
