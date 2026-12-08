'use client';

import { useActionState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { changePassword, PwState } from './actions';

export default function PasswordForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(changePassword, {});
  return (
    <form action={action} className="card card-pad">
      {state.error && <div className="alert alert-error"><AlertCircle />{state.error}</div>}
      {state.ok && <div className="alert alert-ok"><CheckCircle2 />Password changed.</div>}
      <div className="field"><label>Current password</label><input name="current" type="password" autoComplete="current-password" required /></div>
      <div className="field"><label>New password</label><input name="next" type="password" autoComplete="new-password" required minLength={6} /></div>
      <div className="field"><label>Repeat new password</label><input name="confirm" type="password" autoComplete="new-password" required minLength={6} /></div>
      <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Update password'}</button>
    </form>
  );
}
