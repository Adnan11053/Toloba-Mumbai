'use client';

import { useActionState } from 'react';
import { changePassword, PwState } from './actions';

export default function PasswordForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(changePassword, {});
  return (
    <form action={action} className="box" style={{ maxWidth: 420 }}>
      {state.error && <div className="msg msg-error">{state.error}</div>}
      {state.ok && <div className="msg msg-ok">Password changed.</div>}
      <div className="field">
        <label>Current password</label>
        <input name="current" type="password" autoComplete="current-password" required />
      </div>
      <div className="field">
        <label>New password</label>
        <input name="next" type="password" autoComplete="new-password" required minLength={6} />
      </div>
      <div className="field">
        <label>Repeat new password</label>
        <input name="confirm" type="password" autoComplete="new-password" required minLength={6} />
      </div>
      <button className="btn-primary" type="submit" disabled={pending}>Change password</button>
    </form>
  );
}
