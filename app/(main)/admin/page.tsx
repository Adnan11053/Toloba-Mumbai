import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { countsByMohalla, emptyCounts } from '@/lib/counts';

export default async function AdminHome() {
  await requireAdmin();
  const [{ data: mohallas }, counts, { data: links }] = await Promise.all([
    db().from('mohallas').select('id, name').order('name'),
    countsByMohalla(),
    db().from('user_mohallas').select('mohalla_id, app_users(name)'),
  ]);

  const incharges = new Map<number, string[]>();
  for (const l of (links ?? []) as unknown as { mohalla_id: number; app_users: { name: string } | null }[]) {
    if (l.app_users) incharges.set(l.mohalla_id, [...(incharges.get(l.mohalla_id) ?? []), l.app_users.name]);
  }

  const total = emptyCounts();
  for (const c of counts.values()) (Object.keys(total) as (keyof typeof total)[]).forEach((k) => (total[k] += c[k]));

  const rows = (mohallas ?? []).map((m) => ({ ...m, c: counts.get(m.id) ?? emptyCounts() }));
  rows.sort((a, b) => b.c.submitted - a.c.submitted || a.name.localeCompare(b.name));
  const pending = rows.filter((r) => r.c.submitted > 0);
  const rest = rows.filter((r) => r.c.submitted === 0);
  const w = (n: number, t: number) => `${t ? (n / t) * 100 : 0}%`;

  const Row = ({ m }: { m: (typeof rows)[number] }) => (
    <Link href={`/admin/m/${m.id}`} className="item">
      <div className="item-main">
        <div className="item-title">{m.name}</div>
        <div className="item-sub">
          <span>{(incharges.get(m.id) ?? []).join(', ') || 'No incharge'}</span>
          <span className="faint">&middot; {m.c.approved}/{m.c.total} verified</span>
        </div>
        <div className="progress" style={{ marginTop: 9, maxWidth: 360 }}>
          <i className="p-approved" style={{ width: w(m.c.approved, m.c.total) }} />
          <i className="p-submitted" style={{ width: w(m.c.submitted, m.c.total) }} />
          <i className="p-rejected" style={{ width: w(m.c.rejected, m.c.total) }} />
        </div>
      </div>
      <div className="item-side">
        {m.c.submitted > 0 && <span className="pill pill-submitted">{m.c.submitted} to verify</span>}
        <ChevronRight size={18} color="var(--ink-3)" />
      </div>
    </Link>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Admin</div>
          <h1>Verification</h1>
        </div>
        <Link href="/admin/mohallas" className="btn btn-sm">Manage mohallas</Link>
      </div>

      <div className="stats">
        <div className="stat"><b>{total.submitted}</b><span>To verify</span></div>
        <div className="stat"><b>{total.approved}</b><span>Verified</span></div>
        <div className="stat"><b>{total.rejected}</b><span>Sent back</span></div>
        <div className="stat"><b>{total.paid}</b><span>Marked paid</span></div>
        <div className="stat"><b>{total.total}</b><span>Members</span></div>
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          No mohallas yet.<br />
          <Link href="/admin/import" className="btn btn-dark" style={{ marginTop: 14 }}>Import member list</Link>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <>
              <div className="section-title">Waiting for you</div>
              <div className="list">{pending.map((m) => <Row key={m.id} m={m} />)}</div>
            </>
          )}
          {rest.length > 0 && (
            <>
              <div className="section-title">{pending.length ? 'All other mohallas' : 'All mohallas'}</div>
              <div className="list">{rest.map((m) => <Row key={m.id} m={m} />)}</div>
            </>
          )}
        </>
      )}
    </>
  );
}
