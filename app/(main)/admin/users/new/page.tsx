import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import MohallaPicker from '@/components/MohallaPicker';
import { createUser } from '../actions';

export default async function NewUser() {
  await requireAdmin();
  const { data: mohallas } = await db().from('mohallas').select('id, name').order('name');
  return (
    <div style={{ maxWidth: 560 }}>
      <Link href="/admin/users" className="back"><ArrowLeft size={15} /> Users</Link>
      <div className="page-head"><div><h1>Add user</h1><p>They sign in with their ITS. If you leave the password blank, it is their ITS number.</p></div></div>
      <ActionForm action={createUser} className="card card-pad" resetOnOk>
        <div className="grid-2">
          <div className="field"><label>ITS</label><input name="its" type="text" inputMode="numeric" maxLength={8} required /></div>
          <div className="field"><label>Full name</label><input name="name" type="text" required /></div>
          <div className="field">
            <label>Role</label>
            <select name="role" defaultValue="incharge">
              <option value="incharge">Incharge</option>
              <option value="superadmin">Superadmin</option>
            </select>
          </div>
          <div className="field"><label>First password</label><input name="password" type="text" placeholder="Their ITS" /></div>
        </div>
        <div className="field">
          <label>Mohallas</label>
          <p className="small faint" style={{ marginBottom: 8 }}>An incharge sees the full member list of every mohalla ticked here. Superadmins see all mohallas.</p>
          <MohallaPicker mohallas={mohallas ?? []} />
        </div>
        <button className="btn btn-dark btn-lg btn-block" type="submit">Add user</button>
      </ActionForm>
    </div>
  );
}
