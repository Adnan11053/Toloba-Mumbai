import Link from 'next/link';
import { AppUser } from '@/lib/db';
import { logout } from '@/app/login/actions';

export default function TopBar({ user }: { user: AppUser }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">Toloba Mumbai</Link>
        <nav>
          <Link href="/incharge">My Mohalla</Link>
          {user.role === 'superadmin' && (
            <>
              <Link href="/admin">Verification</Link>
              <Link href="/admin/users">Users</Link>
              <Link href="/admin/mohallas">Mohallas</Link>
              <Link href="/admin/import">Excel Import</Link>
            </>
          )}
          <Link href="/account">Password</Link>
        </nav>
        <span className="who">{user.name} ({user.its})</span>
        <form action={logout}>
          <button className="btn-small" type="submit">Logout</button>
        </form>
      </div>
    </header>
  );
}
