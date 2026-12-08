import { requireUser } from '@/lib/auth';
import PasswordForm from './PasswordForm';

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <h1>Change password</h1>
      {user.must_change_password ? (
        <div className="msg msg-warn">
          You are signing in for the first time. Please set your own password to continue.
          Your current password is your ITS number unless the admin told you otherwise.
        </div>
      ) : (
        <p className="muted">Signed in as {user.name} ({user.its}).</p>
      )}
      <PasswordForm />
    </>
  );
}
