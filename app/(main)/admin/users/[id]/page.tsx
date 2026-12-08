import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { db, PERMANENT_ADMIN_ITS } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import MohallaPicker from '@/components/MohallaPicker';
import { updateUser, resetPassword, deleteUser } from '../actions';

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  const [p, admin] = await Promise.all([params, requireAdmin()]);
  const id = Number(p.id);
  const [{ data: u }, { data: mohallas }, { data: links }] = await Promise.all([
    db().from('app_users').select('id, its, name, role, active').eq('id', id).maybeSingle(),
    db().from('mohallas').select('id, name').order('name'),
    db().from('user_mohallas').select('mohalla_id').eq('user_id', id),
  ]);
  if (!u) notFound();
  const permanent = u.its === PERMANENT_ADMIN_ITS;
  const locked = permanent || u.id === admin.id;

  return (
    <div style={{ maxWidth: 560 }}>
      <Link href="/admin/users" className="back"><ArrowLeft size={15} /> Users</Link>
      <div className="page-head">
        <div>
          <h1>{u.name}</h1>
          <p>ITS {u.its}{permanent ? ' · Permanent superadmin' : ''}</p>
        </div>
      </div>

      <div className="section-title" style={{ marginTop: 0 }}>Details and permissions</div>
      <ActionForm action={updateUser} className="card card-pad">
        <input type="hidden" name="id" value={u.id} />
        <div className="grid-2">
          <div className="field"><label>Full name</label><input name="name" type="text" defaultValue={u.name} required /></div>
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
        </div>
        <div className="field">
          {locked && <input type="hidden" name="active" value="on" />}
          <label className="check">
            <input type="checkbox" name={locked ? undefined : 'active'} defaultChecked={u.active} disabled={locked} />
            Can sign in
          </label>
        </div>
        <div className="field">
          <label>Mohallas</label>
          <MohallaPicker mohallas={mohallas ?? []} selected={(links ?? []).map((l) => l.mohalla_id)} />
        </div>
        <button className="btn btn-dark btn-block btn-lg" type="submit">Save changes</button>
      </ActionForm>

      <div className="section-title">Reset password</div>
      <ActionForm action={resetPassword} className="card card-pad">
        <input type="hidden" name="id" value={u.id} />
        <div className="field"><label>New password</label><input name="password" type="text" placeholder="Leave blank to use their ITS" /></div>
        <p className="small faint" style={{ marginBottom: 14 }}>They will be asked to choose their own password on next sign in.</p>
        <button className="btn btn-block" type="submit">Reset password</button>
      </ActionForm>

      {!locked && (
        <>
          <div className="section-title">Remove</div>
          <ActionForm action={deleteUser} confirmText={`Delete ${u.name}? This cannot be undone.`} redirectOnOk="/admin/users" className="card card-pad">
            <input type="hidden" name="id" value={u.id} />
            <p className="small muted" style={{ marginBottom: 14 }}>Deletes the login. Lawazam records they marked stay.</p>
            <button className="btn btn-danger btn-block" type="submit">Delete user</button>
          </ActionForm>
        </>
      )}
    </div>
  );
}
