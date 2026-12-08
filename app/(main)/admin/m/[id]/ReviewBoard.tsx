'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { ArrowLeft, Search, Check, Undo2, X, ChevronLeft, ChevronRight, ExternalLink, Play } from 'lucide-react';
import type { Member, Status } from '@/lib/db';
import StatusTag from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import { approve, sendBack } from './actions';

type Filter = 'all' | Status;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'submitted', label: 'To verify' },
  { key: 'approved', label: 'Verified' },
  { key: 'rejected', label: 'Sent back' },
  { key: 'draft', label: 'Not sent' },
  { key: 'open', label: 'Not marked' },
  { key: 'all', label: 'All' },
];
const QUICK = ['Screenshot not clear', 'Amount is wrong', 'Wrong member', 'Screenshot missing', 'Duplicate screenshot'];

export default function ReviewBoard({
  mohalla, initialMembers, urls,
}: {
  mohalla: { id: number; name: string };
  initialMembers: Member[];
  urls: Record<string, string>;
}) {
  const [members, setMembers] = useState(initialMembers);
  const [filter, setFilter] = useState<Filter>(initialMembers.some((m) => m.status === 'submitted') ? 'submitted' : 'all');
  const [q, setQ] = useState('');
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [rejectFor, setRejectFor] = useState<Member | null>(null);
  const [remark, setRemark] = useState('');
  const [pending, start] = useTransition();
  const { show, node: toast } = useToast();

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, open: 0, draft: 0, submitted: 0, approved: 0, rejected: 0 };
    for (const m of members) { c[m.status]++; c.all++; }
    return c;
  }, [members]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return members.filter((m) => (filter === 'all' || m.status === filter) && (!n || m.name.toLowerCase().includes(n) || m.its.includes(n)));
  }, [members, filter, q]);

  // The viewer walks through a fixed snapshot so the list does not shift under it.
  const [queue, setQueue] = useState<number[]>([]);
  const current = viewIdx !== null ? members.find((m) => m.id === queue[viewIdx]) : undefined;

  const patch = (ids: number[], p: Partial<Member>) => {
    const s = new Set(ids);
    setMembers((list) => list.map((m) => (s.has(m.id) ? { ...m, ...p } : m)));
  };

  const next = useCallback(() => {
    setViewIdx((i) => {
      if (i === null) return i;
      if (i + 1 >= queue.length) { show('All done in this list'); return null; }
      return i + 1;
    });
  }, [queue.length, show]);

  function openViewer(memberId: number) {
    const ids = shown.map((m) => m.id);
    setQueue(ids);
    setViewIdx(Math.max(0, ids.indexOf(memberId)));
  }

  function doApprove(ids: number[], advance = false) {
    start(async () => {
      const res = await approve(ids);
      if (res.error) return show(res.error, true);
      patch(res.ids ?? [], { status: 'approved', remark: null });
      if (!advance) show(`${res.ids?.length ?? 0} verified`);
      if (advance) next();
    });
  }

  function doReject() {
    const m = rejectFor;
    if (!m) return;
    start(async () => {
      const res = await sendBack(m.id, remark);
      if (res.error) return show(res.error, true);
      patch([m.id], { status: 'rejected', remark: remark.trim() });
      setRejectFor(null);
      setRemark('');
      show('Sent back to incharge');
      if (viewIdx !== null) next();
    });
  }

  useEffect(() => {
    if (viewIdx === null || rejectFor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewIdx(null);
      if (e.key === 'ArrowRight') setViewIdx((i) => (i !== null && i + 1 < queue.length ? i + 1 : i));
      if (e.key === 'ArrowLeft') setViewIdx((i) => (i !== null && i > 0 ? i - 1 : i));
      if ((e.key === 'v' || e.key === 'Enter') && current?.status === 'submitted' && !pending) doApprove([current.id], true);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  });

  const unpaidToVerify = shown.filter((m) => m.status === 'submitted' && m.paid === false).map((m) => m.id);
  const toVerify = shown.filter((m) => m.status === 'submitted');

  return (
    <>
      <Link href="/admin" className="back"><ArrowLeft size={15} /> All mohallas</Link>
      <div className="page-head">
        <div>
          <h1>{mohalla.name}</h1>
          <p>{counts.approved} verified &middot; {counts.submitted} to verify &middot; {counts.all} members</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {unpaidToVerify.length > 0 && (
            <button className="btn btn-sm" disabled={pending} onClick={() => {
              if (confirm(`Verify all ${unpaidToVerify.length} "Not paid" entries?`)) doApprove(unpaidToVerify);
            }}>
              <Check /> Verify all not paid ({unpaidToVerify.length})
            </button>
          )}
          {toVerify.length > 0 && (
            <button className="btn btn-sm btn-dark" onClick={() => openViewer(toVerify[0].id)}>
              <Play /> Start review
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search />
          <input type="search" placeholder="Search name or ITS" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f.key} className={'chip' + (filter === f.key ? ' on' : '')} onClick={() => setFilter(f.key)}>
              {f.label} <span>{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="list">
        {shown.map((m) => {
          const url = m.proof_path ? urls[m.proof_path] : undefined;
          return (
            <div key={m.id} className="member">
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
                {url ? (
                  <img src={url} alt="" className="thumb" loading="lazy" onClick={() => openViewer(m.id)} />
                ) : (
                  <div className="thumb-empty" />
                )}
                <div className="item-main">
                  <div className="item-title">{m.name}</div>
                  <div className="item-sub">
                    <span className="num">{m.its}</span>
                    <span>{m.paid === null ? '' : m.paid ? 'Paid' : 'Not paid'}</span>
                    <StatusTag status={m.status} />
                  </div>
                </div>
              </div>
              <div className="member-actions">
                {m.status === 'submitted' && (
                  <>
                    <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => setRejectFor(m)}><Undo2 /> Send back</button>
                    <button className="btn btn-sm btn-accent" disabled={pending} onClick={() => doApprove([m.id])}><Check /> Verify</button>
                  </>
                )}
                {m.status === 'approved' && (
                  <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setRejectFor(m)}>Send back</button>
                )}
              </div>
              {m.remark && m.status === 'rejected' && <div className="row-error remark">{m.remark}</div>}
            </div>
          );
        })}
        {shown.length === 0 && <div className="empty">{q ? 'No one matches your search.' : 'Nothing here.'}</div>}
      </div>

      {current && viewIdx !== null && (
        <div className="viewer">
          <div className="viewer-top">
            <button className="btn btn-ghost-dark icon-btn" onClick={() => setViewIdx(null)} aria-label="Close"><X /></button>
            <div className="who">
              <b>{current.name}</b>
              <span>{current.its} &middot; {viewIdx + 1} of {queue.length}</span>
            </div>
            {current.proof_path && urls[current.proof_path] && (
              <a className="btn btn-ghost-dark icon-btn" href={urls[current.proof_path]} target="_blank" rel="noreferrer" title="Open original"><ExternalLink /></a>
            )}
          </div>
          <div className="viewer-img">
            {current.proof_path && urls[current.proof_path] ? (
              <img src={urls[current.proof_path]} alt="Payment screenshot" />
            ) : (
              <div className="none">
                {current.paid === false ? <>Marked <b>Not paid</b><br />No screenshot needed</> : 'No screenshot'}
              </div>
            )}
            <button className="viewer-nav prev" disabled={viewIdx === 0} onClick={() => setViewIdx(viewIdx - 1)} aria-label="Previous"><ChevronLeft /></button>
            <button className="viewer-nav next" disabled={viewIdx + 1 >= queue.length} onClick={() => setViewIdx(viewIdx + 1)} aria-label="Next"><ChevronRight /></button>
          </div>
          <div className="viewer-meta">
            {current.paid === null ? '' : current.paid ? 'Marked paid' : 'Marked not paid'} &middot; <StatusTag status={current.status} />
          </div>
          <div className="viewer-bottom">
            {current.status === 'submitted' ? (
              <>
                <button className="btn btn-ghost-dark" disabled={pending} onClick={() => setRejectFor(current)}><Undo2 /> Send back</button>
                <button className="btn btn-accent" disabled={pending} onClick={() => doApprove([current.id], true)}><Check /> Verify</button>
              </>
            ) : (
              <button className="btn btn-ghost-dark" onClick={next}>Next <ChevronRight /></button>
            )}
          </div>
        </div>
      )}

      {rejectFor && (
        <div className="sheet-backdrop" onClick={() => setRejectFor(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Send back to incharge</h2>
            <p className="muted small">{rejectFor.name} &middot; {rejectFor.its}</p>
            <div className="quick">
              {QUICK.map((r) => (
                <button key={r} className={'chip' + (remark === r ? ' on' : '')} onClick={() => setRemark(r)}>{r}</button>
              ))}
            </div>
            <textarea placeholder="Or write the reason" value={remark} onChange={(e) => setRemark(e.target.value)} rows={3} />
            <div className="sheet-actions">
              <button className="btn" onClick={() => setRejectFor(null)}>Cancel</button>
              <button className="btn btn-dark" disabled={pending || !remark.trim()} onClick={doReject}>Send back</button>
            </div>
          </div>
        </div>
      )}
      {toast}
    </>
  );
}
