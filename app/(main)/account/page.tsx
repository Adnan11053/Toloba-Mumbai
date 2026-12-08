import { LogOut } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { logout } from '@/app/login/actions';
import PasswordForm from './PasswordForm';

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div style={{ maxWidth: 460 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Account</div>
          <h1>{user.name}</h1>
          <p>ITS {user.its} &middot; {user.role === 'superadmin' ? 'Superadmin' : 'Incharge'}</p>
        </div>
      </div>
      {user.must_change_password && (
        <div className="alert alert-warn">
          Welcome. Please set your own password to continue. Your current password is your ITS number unless the admin gave you another.
        </div>
      )}
      <div className="section-title" style={{ marginTop: 0 }}>Change password</div>
      <PasswordForm />
      {!user.must_change_password && (
        <form action={logout} style={{ marginTop: 26 }}>
          <button className="btn btn-block btn-lg btn-danger" type="submit"><LogOut /> Sign out</button>
        </form>
      )}
    </div>
  );
}
