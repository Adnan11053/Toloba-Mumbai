'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Member } from '@/lib/db';
import StatusTag from '@/components/StatusTag';
import { approve, sendBack } from './actions';

export default function ReviewRow({ m, proofUrl }: { m: Member; proofUrl?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');

  function run(fn: () => Promise<{ error?: string }>) {
    setError('');
    start(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else { setRejecting(false); setRemark(''); router.refresh(); }
    });
  }

  return (
    <tr>
      <td>{m.its}</td>
      <td>
        {m.name}
        {m.remark && <div className="small" style={{ color: '#8a1f17' }}>Remark: {m.remark}</div>}
      </td>
      <td>
        {m.paid === null ? <span className="muted">-</span> : m.paid ? <b>Paid</b> : 'Not paid'}
      </td>
      <td>
        {proofUrl ? (
          <a href={proofUrl} target="_blank" rel="noreferrer" title="Open full size">
            <img src={proofUrl} alt="payment proof" className="proof-thumb" style={{ width: 90, height: 90 }} />
          </a>
        ) : m.paid ? <span className="small" style={{ color: '#8a1f17' }}>Missing</span> : <span className="muted small">-</span>}
      </td>
      <td><StatusTag status={m.status} /></td>
      <td style={{ minWidth: 210 }}>
        {(m.status === 'submitted' || m.status === 'approved') && !rejecting && (
          <div className="choice">
            {m.status === 'submitted' && (
              <button className="btn-small btn-primary" disabled={pending} onClick={() => run(() => approve([m.id]))}>Verify</button>
            )}
            <button className="btn-small btn-danger" disabled={pending} onClick={() => setRejecting(true)}>Send back</button>
          </div>
        )}
        {rejecting && (
          <div>
            <textarea
              rows={2}
              placeholder="What is wrong? (e.g. screenshot unclear, amount wrong)"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              autoFocus
            />
            <div style={{ marginTop: 4, display: 'flex', gap: 6 }}>
              <button className="btn-small btn-danger" disabled={pending} onClick={() => run(() => sendBack(m.id, remark))}>Send back</button>
              <button className="btn-small" disabled={pending} onClick={() => setRejecting(false)}>Cancel</button>
            </div>
          </div>
        )}
        {error && <div className="small" style={{ color: '#8a1f17' }}>{error}</div>}
      </td>
    </tr>
  );
}
