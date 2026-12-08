'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

type R = { error?: string; ok?: string };

export default function ActionForm({
  action, children, confirmText, redirectOnOk, className, style, resetOnOk,
}: {
  action: (prev: R, form: FormData) => Promise<R>;
  children: React.ReactNode;
  confirmText?: string;
  redirectOnOk?: string;
  className?: string;
  style?: React.CSSProperties;
  resetOnOk?: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<R, FormData>(action, {});
  useEffect(() => {
    if (state.ok && redirectOnOk) router.push(redirectOnOk);
  }, [state, redirectOnOk, router]);
  return (
    <form
      action={formAction}
      className={className}
      style={style}
      key={resetOnOk && state.ok ? state.ok + Date.now() : undefined}
      onSubmit={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}
    >
      {state.error && <div className="alert alert-error"><AlertCircle />{state.error}</div>}
      {state.ok && !redirectOnOk && <div className="alert alert-ok"><CheckCircle2 />{state.ok}</div>}
      <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>{children}</fieldset>
    </form>
  );
}
