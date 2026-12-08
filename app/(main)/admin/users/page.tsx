import Link from 'next/link';
import { Plus } from 'lucide-react';
import { db, PERMANENT_ADMIN_ITS } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import UserSearch from './UserSearch';

export default async function UsersPage() {
  await requireAdmin();
  const [{ data: users }, { data: mohallas }, { data: links }] = await Promise.all([
    db().from('app_users').select('id, its, name, role, active').order('name'),
    db().from('mohallas').select('id, name'),
    db().from('user_mohallas').select('user_id, mohalla_id'),
  ]);
  const mName = new Map((mohallas ?? []).map((m) => [m.id, m.name]));
  const byUser = new Map<number, string[]>();
  for (const l of links ?? []) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), mName.get(l.mohalla_id) ?? '?']);

  const rows = (users ?? []).map((u) => ({
    ...u,
    permanent: u.its === PERMANENT_ADMIN_ITS,
    mohallas: byUser.get(u.id) ?? [],
  }));
  rows.sort((a, b) => Number(b.permanent) - Number(a.permanent) || (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'superadmin' ? -1 : 1));

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Manage</div>
          <h1>Users</h1>
          <p>{rows.filter((r) => r.role === 'superadmin').length} superadmins &middot; {rows.filter((r) => r.role === 'incharge').length} incharges</p>
        </div>
        <Link href="/admin/users/new" className="btn btn-dark"><Plus /> Add user</Link>
      </div>
      <UserSearch rows={rows} />
    </>
  );
}

