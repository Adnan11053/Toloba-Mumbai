'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';

type Row = { id: number; its: string; name: string; role: string; active: boolean; permanent: boolean; mohallas: string[] };

export default function UserSearch({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'all' | 'superadmin' | 'incharge'>('all');
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return rows.filter((u) => (role === 'all' || u.role === role) &&
      (!n || u.name.toLowerCase().includes(n) || u.its.includes(n) || u.mohallas.some((m) => m.toLowerCase().includes(n))));
  }, [rows, q, role]);
  return (
    <div className="list">
      <div className="toolbar">
        <div className="search"><Search /><input type="search" placeholder="Search name, ITS or mohalla" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="chips">
          {(['all', 'superadmin', 'incharge'] as const).map((r) => (
            <button key={r} className={'chip' + (role === r ? ' on' : '')} onClick={() => setRole(r)}>
              {r === 'all' ? 'All' : r === 'superadmin' ? 'Superadmins' : 'Incharges'}
            </button>
          ))}
        </div>
      </div>
        {shown.map((u) => (
          <Link key={u.id} href={`/admin/users/${u.id}`} className="item">
            <span className="av">{u.name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('')}</span>
            <div className="item-main">
              <div className="item-title">{u.name}</div>
              <div className="item-sub">
                <span className="num">{u.its}</span>
                <span className="faint">&middot; {u.mohallas.length ? u.mohallas.join(', ') : u.role === 'superadmin' ? 'All mohallas' : 'No mohalla'}</span>
              </div>
            </div>
            <div className="item-side">
              {!u.active && <span className="pill pill-rejected">Disabled</span>}
              {u.role === 'superadmin' && <span className="pill">{u.permanent ? 'Owner' : 'Superadmin'}</span>}
              <ChevronRight size={18} color="var(--ink-3)" />
            </div>
          </Link>
        ))}
        {shown.length === 0 && <div className="empty">No users found.</div>}
    </div>
  );
}
