'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

type R = { error?: string; ok?: string };

export default function ActionForm({
  action, children, confirmText, redirectOnOk, className, style,
}: {
  action: (prev: R, form: FormData) => Promise<R>;
  children: React.ReactNode;
  confirmText?: string;
  redirectOnOk?: string;
  className?: string;
  style?: React.CSSProperties;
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
      onSubmit={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}
    >
      {state.error && <div className="msg msg-error">{state.error}</div>}
      {state.ok && !redirectOnOk && <div className="msg msg-ok">{state.ok}</div>}
      <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0 }}>{children}</fieldset>
    </form>
  );
}
