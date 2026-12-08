import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, PERMANENT_ADMIN_ITS } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import MohallaPicker from '@/components/MohallaPicker';
import { updateUser, resetPassword, deleteUser } from '../actions';

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  const [{ data: u }, { data: mohallas }, { data: links }] = await Promise.all([
    db().from('app_users').select('id, its, name, role, active').eq('id', id).maybeSingle(),
    db().from('mohallas').select('id, name').order('name'),
    db().from('user_mohallas').select('mohalla_id').eq('user_id', id),
  ]);
  if (!u) notFound();
  const locked = u.its === PERMANENT_ADMIN_ITS || u.id === admin.id;

  return (
    <>
      <p className="small"><Link href="/admin/users">&larr; All users</Link></p>
      <h1>{u.name}</h1>
      <p className="muted">ITS {u.its}{u.its === PERMANENT_ADMIN_ITS && ' - permanent superadmin'}</p>

      <ActionForm action={updateUser} className="box">
        <input type="hidden" name="id" value={u.id} />
        <div className="row">
          <div className="field"><label>Name</label><input name="name" type="text" defaultValue={u.name} required /></div>
          <div className="field">
            <label>Role</label>
            {locked ? (
              <><input type="hidden" name="role" value="superadmin" /><input type="text" value="Superadmin" disabled /></>
            ) : (
              <select name="role" defaultValue={u.role}>
                <option value="incharge">Incharge</option>
                <option value="superadmin">Superadmin</option>
              </select>
            )}
          </div>
          <div className="field shrink">
            <label>&nbsp;</label>
            {locked ? <input type="hidden" name="active" value="on" /> : null}
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#1c1c1c', fontSize: 14 }}>
              <input type="checkbox" name={locked ? undefined : 'active'} defaultChecked={u.active} disabled={locked} /> Can sign in
            </label>
          </div>
        </div>
        <div className="field">
          <label>Mohallas this user looks after</label>
          <MohallaPicker mohallas={mohallas ?? []} selected={(links ?? []).map((l) => l.mohalla_id)} />
        </div>
        <button className="btn-primary" type="submit">Save</button>
      </ActionForm>

      <ActionForm action={resetPassword} className="box">
        <input type="hidden" name="id" value={u.id} />
        <h2 style={{ marginTop: 0 }}>Reset password</h2>
        <div className="row">
          <div className="field"><label>New password (blank = their ITS)</label><input name="password" type="text" /></div>
          <div className="field shrink"><button type="submit">Reset password</button></div>
        </div>
      </ActionForm>

      {!locked && (
        <ActionForm action={deleteUser} confirmText={`Delete ${u.name}? This cannot be undone.`} redirectOnOk="/admin/users" className="box">
          <input type="hidden" name="id" value={u.id} />
          <h2 style={{ marginTop: 0 }}>Delete user</h2>
          <p className="small muted">Removes the login. Member records they marked are kept.</p>
          <button className="btn-danger" type="submit">Delete user</button>
        </ActionForm>
      )}
    </>
  );
}
