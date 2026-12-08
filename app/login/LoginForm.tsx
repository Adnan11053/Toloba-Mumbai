'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { login, LoginState } from './actions';

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action}>
      {state.error && <div className="alert alert-error"><AlertCircle />{state.error}</div>}
      <div className="field">
        <label htmlFor="its">ITS number</label>
        <input id="its" name="its" type="text" inputMode="numeric" pattern="\d{8}" maxLength={8} autoComplete="username" placeholder="8 digits" required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <div style={{ position: 'relative' }}>
          <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required style={{ paddingRight: 44 }} />
          <button type="button" className="btn btn-ghost icon-btn" onClick={() => setShow(!show)}
            style={{ position: 'absolute', right: 2, top: 2, height: 40 }} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
      </div>
      <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={pending} style={{ marginTop: 6 }}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
