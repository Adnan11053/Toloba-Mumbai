'use client';

import { useActionState } from 'react';
import { login, LoginState } from './actions';

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="box">
      {state.error && <div className="msg msg-error">{state.error}</div>}
      <div className="field">
        <label htmlFor="its">ITS number</label>
        <input id="its" name="its" type="text" inputMode="numeric" maxLength={8} autoComplete="username" required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn-primary" type="submit" disabled={pending} style={{ width: '100%' }}>
        {pending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
