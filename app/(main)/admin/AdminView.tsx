'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, CheckCircle2, MapPin } from 'lucide-react';
import type { Member, ProofLinks } from '@/lib/db';
import type { TagCounts } from '@/lib/tags';
import ReviewBoard from './ReviewBoard';

export type MohallaOption = { id: number; name: string; total: number; approved: number; review: number; complete: boolean };

export default function AdminView({
  section, options: initialOptions, selectedId: initialId, members: initialMembers, links: initialLinks,
}: {
  section: 'pending' | 'approved';
  options: MohallaOption[];
  selectedId: number | null;
  members: Member[] | null;
  links: ProofLinks | null;
}) {
  const router = useRouter();
  const [options, setOptions] = useState(initialOptions);
  // Switching mohalla loads just that mohalla in the background instead of re-rendering the whole page.
  const [board, setBoard] = useState({ id: initialId, members: initialMembers, links: initialLinks });
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const selectedId = loadingId ?? board.id;
  const { members, links } = board;
  const selected = options.find((o) => o.id === selectedId) ?? null;
  const pending = options.filter((o) => !o.complete);
  const approved = options.filter((o) => o.complete);
  const list = section === 'approved' ? approved : pending;
  // Keep the selected mohalla in the dropdown even if it just became complete.
  const shownList = selected && !list.some((o) => o.id === selected.id) ? [selected, ...list] : list;
  const needs = shownList.filter((o) => o.review > 0);
  const rest = shownList.filter((o) => o.review === 0);
  const label = (o: MohallaOption) => `${o.name} — ${o.approved}/${o.total} approved${o.review ? ` · ${o.review} to review` : ''}`;

  // The board reports its live counts; update the dropdown without reloading the page.
  async function choose(id: number) {
    setLoadingId(id);
    setFailed(false);
    try {
      const res = await fetch('/admin/live', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mohallaId: id }) });
      if (!res.ok) throw new Error();
      const data: { members: Member[]; links: ProofLinks } = await res.json();
      setBoard({ id, members: data.members, links: data.links });
      window.history.replaceState(null, '', `/admin?m=${id}`);
    } catch {
      setFailed(true);
    } finally {
      setLoadingId(null);
    }
  }

  const onCounts = useCallback((id: number, c: TagCounts) => {
    setOptions((opts) => opts.map((o) => (o.id === id
      ? { ...o, total: c.all, approved: c.approved, review: c.pending, complete: c.all > 0 && c.approved === c.all }
      : o)));
  }, []);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Review</div>
          <h1>Verification</h1>
          <p>{(() => {
            const n = pending.reduce((s, o) => s + o.review, 0);
            const k = pending.filter((o) => o.review).length;
            return n === 0 ? 'Nothing waiting for review' : `${n} entr${n === 1 ? 'y' : 'ies'} waiting in ${k} mohalla${k === 1 ? '' : 's'}`;
          })()}</p>
        </div>
        <div className="page-actions">
          <a className="btn" href="/admin/export?all=1"><Download /> Export all</a>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-head">
          <div className="tabs" role="tablist">
            <button className={section === 'pending' ? 'on' : ''} onClick={() => router.push('/admin?s=pending')}>
              In progress <span>{pending.length}</span>
            </button>
            <button className={section === 'approved' ? 'on' : ''} onClick={() => router.push('/admin?s=approved')}>
              Approved <span>{approved.length}</span>
            </button>
          </div>
          <Link href="/admin/mohallas" className="btn btn-sm btn-ghost hide-sm"><MapPin /> Manage mohallas</Link>
        </div>
        {shownList.length > 0 ? (
          <div className="switchbar">
            <select aria-label="Mohalla" value={selectedId ?? ''} disabled={loadingId !== null} onChange={(e) => choose(Number(e.target.value))}>
              {needs.length > 0 && (
                <optgroup label="New entries to review">
                  {needs.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
                </optgroup>
              )}
              {rest.length > 0 && (
                <optgroup label={section === 'approved' ? 'Fully approved' : 'Nothing new'}>
                  {rest.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
                </optgroup>
              )}
            </select>
            {selected && (
              <a className="btn" href={`/admin/export?m=${selected.id}`}><Download /> Export mohalla</a>
            )}
          </div>
        ) : (
          <div className="empty" style={{ padding: '36px 16px' }}>
            <CheckCircle2 />
            <b>{section === 'approved' ? 'No mohalla fully approved yet' : 'All mohallas are fully approved'}</b>
            {section === 'approved' ? 'A mohalla moves here once every member is approved.' : 'Nice work.'}
          </div>
        )}
      </div>

      {loadingId !== null && <div className="card empty" style={{ padding: '36px 16px' }}><b>Loading…</b></div>}
      {failed && <div className="alert alert-error"><div>Could not load that mohalla. Check your connection and try again.</div></div>}
      {loadingId === null && selected && members && links && (
        <ReviewBoard key={selected.id} mohalla={selected} initialMembers={members} initialLinks={links} onCounts={onCounts} />
      )}
    </>
  );
}
