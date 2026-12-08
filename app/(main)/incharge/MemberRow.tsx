'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Member } from '@/lib/db';
import StatusTag from '@/components/StatusTag';
import { compressImage } from '@/lib/compress';
import { markMember, clearMark } from './actions';

export default function MemberRow({ m, proofUrl }: { m: Member; proofUrl?: string }) {
  const router = useRouter();
  const editable = m.status === 'open' || m.status === 'draft' || m.status === 'rejected';
  const [choosingPaid, setChoosingPaid] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function save(paid: boolean, file?: File) {
    setError('');
    start(async () => {
      const fd = new FormData();
      fd.set('id', String(m.id));
      fd.set('paid', paid ? 'yes' : 'no');
      if (file) {
        try {
          const blob = await compressImage(file);
          fd.set('proof', new File([blob], 'proof.jpg', { type: blob.type || 'image/jpeg' }));
        } catch (e) {
          setError((e as Error).message);
          return;
        }
      }
      const res = await markMember(fd);
      if (res.error) setError(res.error);
      else {
        setChoosingPaid(false);
        router.refresh();
      }
    });
  }

  function clear() {
    start(async () => {
      const res = await clearMark(m.id);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  const showPaidUpload = editable && (choosingPaid || (m.status === 'rejected' && m.paid));

  return (
    <tr>
      <td>{m.its}</td>
      <td>
        {m.name}
        {m.mobile && <div className="small muted">{m.mobile}</div>}
        {m.status === 'rejected' && m.remark && (
          <div className="small" style={{ color: '#8a1f17', marginTop: 4 }}>Admin: {m.remark}</div>
        )}
      </td>
      <td>
        <StatusTag status={m.status} />
        {m.paid !== null && (
          <div className="small" style={{ marginTop: 4 }}>{m.paid ? 'Paid' : 'Not paid'}</div>
        )}
      </td>
      <td>
        {proofUrl ? (
          <a href={proofUrl} target="_blank" rel="noreferrer"><img src={proofUrl} alt="proof" className="proof-thumb" /></a>
        ) : (
          <span className="muted small">-</span>
        )}
      </td>
      <td style={{ minWidth: 220 }}>
        {editable ? (
          <>
            <div className="choice">
              <button
                type="button"
                className={'btn-small ' + (m.paid === true || choosingPaid ? 'sel-yes' : '')}
                disabled={pending}
                onClick={() => setChoosingPaid(true)}
              >Paid</button>
              <button
                type="button"
                className={'btn-small ' + (m.paid === false && !choosingPaid ? 'sel-no' : '')}
                disabled={pending}
                onClick={() => { setChoosingPaid(false); save(false); }}
              >Not paid</button>
              {m.status === 'draft' && (
                <button type="button" className="btn-small" disabled={pending} onClick={clear}>Clear</button>
              )}
            </div>
            {showPaidUpload && (
              <div style={{ marginTop: 8 }}>
                <label className="small">
                  {m.status === 'rejected' ? 'Upload a new payment screenshot' : 'Payment screenshot'}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  disabled={pending}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) save(true, f); }}
                />
              </div>
            )}
            {pending && <div className="small muted">Saving...</div>}
            {error && <div className="small" style={{ color: '#8a1f17' }}>{error}</div>}
          </>
        ) : (
          <span className="small muted">{m.status === 'approved' ? 'Done' : 'Locked'}</span>
        )}
      </td>
    </tr>
  );
}
