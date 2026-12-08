'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Check, Undo2, X, ChevronLeft, ChevronRight, ExternalLink, Play, CheckCircle2 } from 'lucide-react';
import type { Member } from '@/lib/db';
import StatusTag, { LawazamTag } from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import { matches, tagCounts, TagKey, lawazamLabel } from '@/lib/tags';
import { approve, sendBack, fetchMohalla } from './actions';

const STATS: { key: TagKey; label: string; dot: string }[] = [
  { key: 'pending', label: 'To review', dot: '#6f97d8' },
  { key: 'paid', label: 'Paid', dot: '#0e6b47' },
  { key: 'unpaid', label: 'Not paid', dot: '#b07a2a' },
  { key: 'noentry', label: 'No entry', dot: '#b9b8b1' },
  { key: 'approved', label: 'Approved', dot: '#0e6b47' },
  { key: 'rejected', label: 'Sent back', dot: '#b3261e' },
];
const QUICK = ['Screenshot not clear', 'Amount is wrong', 'Wrong member', 'Screenshot missing', 'Duplicate screenshot'];
const POLL_MS = 15000;

export default function ReviewBoard({
  mohalla, initialMembers, initialUrls,
}: {
  mohalla: { id: number; name: string };
  initialMembers: Member[];
  initialUrls: Record<string, string>;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [urls, setUrls] = useState(initialUrls);
  const [filter, setFilter] = useState<TagKey>(initialMembers.some((m) => matches(m, 'pending')) ? 'pending' : 'all');
  const [q, setQ] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [rejectFor, setRejectFor] = useState<Member | null>(null);
  const [remark, setRemark] = useState('');
  const [pending, start] = useTransition();
  const { show, node: toast } = useToast();
  const urlsRef = useRef(urls);
  urlsRef.current = urls;
  const seenPending = useRef(new Set(initialMembers.filter((m) => matches(m, 'pending')).map((m) => m.id + ':' + m.submitted_at)));

  const counts = useMemo(() => tagCounts(members), [members]);
  const complete = counts.all > 0 && counts.approved === counts.all;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return members.filter((m) => matches(m, filter) && (!n || m.name.toLowerCase().includes(n) || m.its.includes(n)));
  }, [members, filter, q]);
  const current = viewIdx !== null ? members.find((m) => m.id === queue[viewIdx]) : undefined;

  // Live: pick up new entries from incharges as they arrive.
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden || stop) return;
      try {
        const res = await fetchMohalla(mohalla.id, Object.keys(urlsRef.current));
        if (stop) return;
        const fresh = res.members.filter((m) => matches(m, 'pending') && !seenPending.current.has(m.id + ':' + m.submitted_at));
        fresh.forEach((m) => seenPending.current.add(m.id + ':' + m.submitted_at));
        setUrls((u) => ({ ...u, ...res.urls }));
        setMembers(res.members);
        if (fresh.length) show(`${fresh.length} new entr${fresh.length === 1 ? 'y' : 'ies'} arrived`);
      } catch { /* offline: try again next tick */ }
    };
    const id = setInterval(tick, POLL_MS);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [mohalla.id, show]);

  const patch = (ids: number[], p: Partial<Member>) => {
    const s = new Set(ids);
    setMembers((list) => list.map((m) => (s.has(m.id) ? { ...m, ...p } : m)));
  };

  const next = useCallback(() => {
    setViewIdx((i) => {
      if (i === null) return i;
      if (i + 1 >= queue.length) { show('Reached the end of this list'); return null; }
      return i + 1;
    });
  }, [queue.length, show]);

  function openViewer(memberId: number) {
    const ids = shown.map((m) => m.id);
    setQueue(ids);
    setViewIdx(Math.max(0, ids.indexOf(memberId)));
  }

  function afterChange() {
    router.refresh(); // updates dropdown counts / moves completed mohalla to Approved
  }

  function doApprove(ids: number[], advance = false) {
    start(async () => {
      const res = await approve(ids);
      if (res.error) return show(res.error, true);
      patch(res.ids ?? [], { status: 'approved', remark: null });
      if (advance) next(); else show(`${res.ids?.length ?? 0} approved`);
      afterChange();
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
      afterChange();
    });
  }

  useEffect(() => {
    if (viewIdx === null || rejectFor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewIdx(null);
      if (e.key === 'ArrowRight') setViewIdx((i) => (i !== null && i + 1 < queue.length ? i + 1 : i));
      if (e.key === 'ArrowLeft') setViewIdx((i) => (i !== null && i > 0 ? i - 1 : i));
      if (e.key === 'Enter' && current && matches(current, 'pending') && !pending) doApprove([current.id], true);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  });

  const toReviewShown = shown.filter((m) => matches(m, 'pending'));
  const unpaidToReview = toReviewShown.filter((m) => m.paid === false).map((m) => m.id);

  return (
    <>
      {complete && (
        <div className="complete-banner"><CheckCircle2 /> All {counts.all} members approved. This mohalla is in the Approved section.</div>
      )}

      <div className="stats tagstats">
        {STATS.map((s) => (
          <button
            key={s.key}
            className={'stat clickable' + (filter === s.key ? ' sel' : '')}
            onClick={() => setFilter(filter === s.key ? 'all' : s.key)}
          >
            <b>{counts[s.key]}</b>
            <span><i className="dot" style={{ background: s.dot }} />{s.label}</span>
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span className="live">Live &middot; new entries appear automatically</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {unpaidToReview.length > 0 && (
            <button className="btn btn-sm" disabled={pending} onClick={() => {
              if (confirm(`Approve all ${unpaidToReview.length} "Not paid" entries?`)) doApprove(unpaidToReview);
            }}>
              <Check /> Approve all not paid ({unpaidToReview.length})
            </button>
          )}
          {toReviewShown.length > 0 && (
            <button className="btn btn-sm btn-dark" onClick={() => {
              const ids = toReviewShown.map((m) => m.id);
              setQueue(ids);
              setViewIdx(0);
            }}>
              <Play /> Review one by one
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <Search />
          <input type="search" placeholder={`Search in ${mohalla.name}`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="showing">
          <span>Showing <b>{filter === 'all' ? 'all members' : STATS.find((x) => x.key === filter)?.label}</b> &middot; {shown.length}</span>
          {filter !== 'all' && <button onClick={() => setFilter('all')}>Show all {counts.all}</button>}
        </div>
      </div>

      <div className="list">
        {shown.map((m) => {
          const url = m.proof_path ? urls[m.proof_path] : undefined;
          const reviewable = matches(m, 'pending');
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
                    <LawazamTag m={m} />
                    <StatusTag m={m} />
                  </div>
                </div>
              </div>
              <div className="member-actions">
                {reviewable && (
                  <>
                    <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => setRejectFor(m)}><Undo2 /> Send back</button>
                    <button className="btn btn-sm btn-accent" disabled={pending} onClick={() => doApprove([m.id])}><Check /> Approve</button>
                  </>
                )}
                {m.status === 'approved' && (
                  <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setRejectFor(m)}>Send back</button>
                )}
                {m.status === 'open' && <span className="small faint">Waiting for incharge</span>}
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
          <div className="viewer-meta">{lawazamLabel(current)} &middot; <StatusTag m={current} /></div>
          <div className="viewer-bottom">
            {matches(current, 'pending') ? (
              <>
                <button className="btn btn-ghost-dark" disabled={pending} onClick={() => setRejectFor(current)}><Undo2 /> Send back</button>
                <button className="btn btn-accent" disabled={pending} onClick={() => doApprove([current.id], true)}><Check /> Approve</button>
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
