'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { submitMohalla } from './actions';

export default function SubmitButton({ mohallaId, count }: { mohallaId: number; count: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [pending, start] = useTransition();
  return (
    <div>
      {msg.ok && <div className="msg msg-ok">{msg.ok}</div>}
      {msg.error && <div className="msg msg-error">{msg.error}</div>}
      <button
        className="btn-primary"
        disabled={pending || count === 0}
        onClick={() => {
          if (!confirm(`Send ${count} marked entr${count === 1 ? 'y' : 'ies'} to admin? You cannot edit them after sending.`)) return;
          start(async () => {
            const res = await submitMohalla(mohallaId);
            setMsg(res);
            router.refresh();
          });
        }}
      >
        {pending ? 'Sending...' : `Send ${count} to admin`}
      </button>
    </div>
  );
}
