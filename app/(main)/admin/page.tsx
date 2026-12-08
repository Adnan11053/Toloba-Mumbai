import Link from 'next/link';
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
    if (!l.app_users) continue;
    incharges.set(l.mohalla_id, [...(incharges.get(l.mohalla_id) ?? []), l.app_users.name]);
  }

  const total = emptyCounts();
  for (const c of counts.values()) {
    (Object.keys(total) as (keyof typeof total)[]).forEach((k) => (total[k] += c[k]));
  }

  const rows = (mohallas ?? []).map((m) => ({ ...m, c: counts.get(m.id) ?? emptyCounts() }));
  rows.sort((a, b) => b.c.submitted - a.c.submitted || a.name.localeCompare(b.name));

  return (
    <>
      <h1>Verification</h1>
      <p className="muted small">Mohallas with entries waiting for verification are listed first.</p>

      <div className="stats">
        <div><b>{total.total}</b><span>Members</span></div>
        <div><b>{total.submitted}</b><span>Awaiting verification</span></div>
        <div><b>{total.approved}</b><span>Verified</span></div>
        <div><b>{total.rejected}</b><span>Sent back</span></div>
        <div><b>{total.open + total.draft}</b><span>Not yet sent</span></div>
        <div><b>{total.paid}</b><span>Marked paid</span></div>
      </div>

      {rows.length === 0 ? (
        <div className="msg msg-warn">No mohallas yet. Use <Link href="/admin/import">Excel Import</Link> to load the member list.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mohalla</th>
                <th className="hide-sm">Incharge</th>
                <th className="num">Members</th>
                <th className="num">Awaiting</th>
                <th className="num">Verified</th>
                <th className="num">Sent back</th>
                <th className="num hide-sm">Not sent</th>
                <th className="num">Paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td><Link href={`/admin/m/${m.id}`}>{m.name}</Link></td>
                  <td className="hide-sm small">{(incharges.get(m.id) ?? []).join(', ') || <span className="muted">none</span>}</td>
                  <td className="num">{m.c.total}</td>
                  <td className="num">{m.c.submitted > 0 ? <b><Link href={`/admin/m/${m.id}?f=submitted`}>{m.c.submitted}</Link></b> : 0}</td>
                  <td className="num">{m.c.approved}</td>
                  <td className="num">{m.c.rejected}</td>
                  <td className="num hide-sm">{m.c.open + m.c.draft}</td>
                  <td className="num">{m.c.paid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
