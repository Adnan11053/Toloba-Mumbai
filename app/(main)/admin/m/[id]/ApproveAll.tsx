'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { approve } from './actions';

export default function ApproveAll({ ids, label }: { ids: number[]; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!ids.length) return null;
  return (
    <button
      className="btn-small"
      disabled={pending}
      onClick={() => {
        if (!confirm(`${label}: verify ${ids.length} entr${ids.length === 1 ? 'y' : 'ies'}?`)) return;
        start(async () => {
          const res = await approve(ids);
          if (res.error) alert(res.error);
          router.refresh();
        });
      }}
    >
      {pending ? 'Working...' : `${label} (${ids.length})`}
    </button>
  );
}
