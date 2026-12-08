import Link from 'next/link';
import { db, PERMANENT_ADMIN_ITS } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import MohallaPicker from '@/components/MohallaPicker';
import { createUser } from './actions';

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? '').trim();
  const [{ data: users }, { data: mohallas }, { data: links }] = await Promise.all([
    db().from('app_users').select('id, its, name, role, active').order('role', { ascending: false }).order('name'),
    db().from('mohallas').select('id, name').order('name'),
    db().from('user_mohallas').select('user_id, mohalla_id'),
  ]);
  const mName = new Map((mohallas ?? []).map((m) => [m.id, m.name]));
  const byUser = new Map<number, string[]>();
  for (const l of links ?? []) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), mName.get(l.mohalla_id) ?? '?']);

  const needle = q.toLowerCase();
  const shown = (users ?? []).filter(
    (u) => !needle || u.name.toLowerCase().includes(needle) || u.its.includes(needle) ||
      (byUser.get(u.id) ?? []).some((n) => n.toLowerCase().includes(needle)),
  );

  return (
    <>
      <h1>Users and permissions</h1>
      <p className="muted small">Superadmins can verify all mohallas and manage users. Incharges see only the mohallas ticked for them.</p>

      <details className="box">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Add a user</summary>
        <ActionForm action={createUser} style={{ marginTop: 12 }}>
          <div className="row">
            <div className="field"><label>ITS</label><input name="its" type="text" inputMode="numeric" maxLength={8} required /></div>
            <div className="field"><label>Name</label><input name="name" type="text" required /></div>
            <div className="field">
              <label>Role</label>
              <select name="role" defaultValue="incharge">
                <option value="incharge">Incharge</option>
                <option value="superadmin">Superadmin</option>
              </select>
            </div>
            <div className="field"><label>First password (blank = ITS)</label><input name="password" type="text" /></div>
          </div>
          <div className="field"><label>Mohallas</label><MohallaPicker mohallas={mohallas ?? []} /></div>
          <button className="btn-primary" type="submit">Add user</button>
        </ActionForm>
      </details>

      <form method="get" className="row" style={{ marginBottom: 10 }}>
        <div><input type="search" name="q" defaultValue={q} placeholder="Search name, ITS or mohalla" /></div>
        <div className="shrink"><button type="submit">Search</button></div>
      </form>

      <div className="table-wrap">
        <table>
          <thead><tr><th>ITS</th><th>Name</th><th>Role</th><th>Mohallas</th><th>Access</th><th></th></tr></thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.id}>
                <td>{u.its}</td>
                <td>{u.name}{u.its === PERMANENT_ADMIN_ITS && <div className="small muted">Permanent</div>}</td>
                <td>{u.role === 'superadmin' ? <b>Superadmin</b> : 'Incharge'}</td>
                <td className="small">{(byUser.get(u.id) ?? []).join(', ') || <span className="muted">{u.role === 'superadmin' ? 'all' : 'none'}</span>}</td>
                <td>{u.active ? 'Active' : <span style={{ color: '#8a1f17' }}>Disabled</span>}</td>
                <td><Link href={`/admin/users/${u.id}`}>Edit</Link></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={6} className="muted">No users found.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
