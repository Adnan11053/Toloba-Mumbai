'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Search, Check, Undo2, X, ChevronLeft, ChevronRight, ExternalLink, Play, CheckCircle2, Inbox } from 'lucide-react';
import type { Member, ProofLinks } from '@/lib/db';
import StatusTag, { LawazamTag } from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import { matches, tagCounts, TagKey, TagCounts } from '@/lib/tags';
import { approve, sendBack } from './actions';

const KPIS: { key: TagKey; label: string; color: string }[] = [
  { key: 'pending', label: 'To review', color: '#7aa0e6' },
  { key: 'paid', label: 'Paid', color: '#0b6b4f' },
  { key: 'other', label: 'Paid other way', color: '#8d68d6' },
  { key: 'unpaid', label: 'Not paid', color: '#c08a2b' },
  { key: 'noentry', label: 'No entry', color: '#c4c4cc' },
  { key: 'approved', label: 'Approved', color: '#0b6b4f' },
  { key: 'rejected', label: 'Sent back', color: '#e0625a' },
];
const QUICK = ['Screenshot not clear', 'Amount is wrong', 'Wrong member', 'Screenshot missing', 'Duplicate screenshot'];
const POLL_MS = 20000;

export default function ReviewBoard({
  mohalla, initialMembers, initialLinks, onCounts,
}: {
  mohalla: { id: number; name: string };
  initialMembers: Member[];
  initialLinks: ProofLinks;
  onCounts: (id: number, c: TagCounts) => void;
}) {
  const [members, setMembers] = useState(initialMembers);
  const [links, setLinks] = useState(initialLinks);
  const [filter, setFilter] = useState<TagKey>(initialMembers.some((m) => matches(m, 'pending')) ? 'pending' : 'all');
  const [q, setQ] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [rejectFor, setRejectFor] = useState<Member | null>(null);
  const [remark, setRemark] = useState('');
  const [pending, start] = useTransition();
  const { show, node: toast } = useToast();
  const linksRef = useRef(links);
  linksRef.current = links;
  const seen = useRef(new Set(initialMembers.filter((m) => matches(m, 'pending')).map((m) => m.id + ':' + m.submitted_at)));

  const counts = useMemo(() => tagCounts(members), [members]);
  // Lets the poller ignore a response that is older than something the admin just did.
  const changes = useRef(0);
  const saving = useRef(0);
  const complete = counts.all > 0 && counts.approved === counts.all;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return members.filter((m) => matches(m, filter) && (!n || m.name.toLowerCase().includes(n) || m.its.includes(n)));
  }, [members, filter, q]);
  const current = viewIdx !== null ? members.find((m) => m.id === queue[viewIdx]) : undefined;
  const callNote = (m: Member) => `Paid other way: call ${m.marker_name ?? 'the incharge'}${m.marker_its ? ` (ITS ${m.marker_its})` : ''} to confirm how it was paid, then approve.`;
  const fullUrl = (m?: Member) => (m?.proof_path ? links.full[m.proof_path] ?? links.thumb[m.proof_path] : undefined);

  useEffect(() => { onCounts(mohalla.id, counts); }, [counts, mohalla.id, onCounts]);

  // Live: pick up entries from incharges as they arrive (only while the tab is visible).
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden || stop) return;
      try {
        const at = changes.current;
        const response = await fetch('/admin/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mohallaId: mohalla.id, known: Object.keys(linksRef.current.full) }),
        });
        if (!response.ok) return;
        const res: { members: Member[]; links: ProofLinks } = await response.json();
        if (stop || saving.current || at !== changes.current) return;
        const fresh = res.members.filter((m) => matches(m, 'pending') && !seen.current.has(m.id + ':' + m.submitted_at));
        fresh.forEach((m) => seen.current.add(m.id + ':' + m.submitted_at));
        setLinks((l) => ({ full: { ...l.full, ...res.links.full }, thumb: { ...l.thumb, ...res.links.thumb } }));
        setMembers(res.members);
        if (fresh.length) show(`${fresh.length} new entr${fresh.length === 1 ? 'y' : 'ies'} arrived`);
      } catch { /* offline - next tick */ }
    };
    const id = setInterval(tick, POLL_MS);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [mohalla.id, show]);

  // Full-size screenshots are signed only when needed: the one being viewed and the next two.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (viewIdx === null) return;
    const want = [0, 1, 2]
      .map((d) => members.find((m) => m.id === queue[viewIdx + d])?.proof_path)
      .filter((p): p is string => !!p && !linksRef.current.full[p] && !asked.current.has(p));
    if (!want.length) return;
    want.forEach((p) => asked.current.add(p));
    fetch('/admin/proof', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paths: want }) })
      .then((r) => (r.ok ? r.json() : {}))
      .then((full: Record<string, string>) => setLinks((l) => ({ ...l, full: { ...l.full, ...full } })))
      .catch(() => want.forEach((p) => asked.current.delete(p)));
  }, [viewIdx, queue, members]);

  // Preload the next screenshot in the review queue so stepping through is instant.
  useEffect(() => {
    if (viewIdx === null) return;
    const nextM = members.find((m) => m.id === queue[viewIdx + 1]);
    const u = nextM?.proof_path ? links.full[nextM.proof_path] : undefined;
    if (u) { const img = new Image(); img.src = u; }
  });

  const patch = (ids: number[], p: Partial<Member>) => {
    const s = new Set(ids);
    setMembers((list) => list.map((m) => (s.has(m.id) ? { ...m, ...p } : m)));
  };

  const next = useCallback(() => {
    setViewIdx((i) => {
      if (i === null) return i;
      if (i + 1 >= queue.length) { show('You reached the end of this list'); return null; }
      return i + 1;
    });
  }, [queue.length, show]);

  function openViewer(memberId: number) {
    const ids = shown.map((m) => m.id);
    setQueue(ids);
    setViewIdx(Math.max(0, ids.indexOf(memberId)));
  }

  function doApprove(ids: number[], advance = false) {
    const others = members.filter((m) => ids.includes(m.id) && m.paid_other);
    if (others.length && !confirm(others.length === 1
      ? `${others[0].name} paid another way.\n\nHave you called ${others[0].marker_name ?? 'the incharge'} and confirmed how it was paid?`
      : `${others.length} of these were paid another way. Have you called the incharges and confirmed them?`)) return;
    // Optimistic: update right away, roll back if the server refuses.
    const before = members;
    patch(ids, { status: 'approved', remark: null });
    changes.current++;
    saving.current++;
    if (advance) next(); else show(`${ids.length} approved`);
    start(async () => {
      try {
        const res = await approve(ids);
        if (res.error) { setMembers(before); show(res.error, true); }
      } catch {
        setMembers(before);
        show('Could not approve. Check your connection.', true);
      } finally {
        saving.current--;
      }
    });
  }

  function doReject() {
    const m = rejectFor;
    if (!m) return;
    const text = remark.trim();
    patch([m.id], { status: 'rejected', remark: text });
    changes.current++;
    saving.current++;
    setRejectFor(null);
    setRemark('');
    show('Sent back to incharge');
    if (viewIdx !== null) next();
    start(async () => {
      const undo = () => setMembers((list) => list.map((x) => (x.id === m.id ? m : x)));
      try {
        const res = await sendBack(m.id, text);
        if (res.error) { undo(); show(res.error, true); }
      } catch {
        undo();
        show('Could not send back. Check your connection.', true);
      } finally {
        saving.current--;
      }
    });
  }

  useEffect(() => {
    if (viewIdx === null || rejectFor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewIdx(null);
      if (e.key === 'ArrowRight') setViewIdx((i) => (i !== null && i + 1 < queue.length ? i + 1 : i));
      if (e.key === 'ArrowLeft') setViewIdx((i) => (i !== null && i > 0 ? i - 1 : i));
      if (e.key === 'Enter' && current && matches(current, 'pending')) doApprove([current.id], true);
      if (e.key.toLowerCase() === 'r' && current && matches(current, 'pending')) setRejectFor(current);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  });

  const toReview = shown.filter((m) => matches(m, 'pending'));
  const unpaidToReview = toReview.filter((m) => m.paid === false).map((m) => m.id);

  return (
    <>
      {complete && (
        <div className="complete-banner"><CheckCircle2 /> All {counts.all} members of {mohalla.name} are approved. This mohalla is in the Approved section.</div>
      )}

      <div className="kpis">
        {KPIS.map((k) => (
          <button key={k.key} className={'kpi' + (filter === k.key ? ' sel' : '')} onClick={() => setFilter(filter === k.key ? 'all' : k.key)}>
            <div className="kpi-label"><i style={{ background: k.color }} />{k.label}</div>
            <div className="kpi-value">{counts[k.key]}</div>
          </button>
        ))}
      </div>

      <div className="status-line">
        <span className="live">Live &middot; new entries appear automatically</span>
        <div className="page-actions">
          {unpaidToReview.length > 0 && (
            <button className="btn btn-sm" disabled={pending} onClick={() => {
              if (confirm(`Approve all ${unpaidToReview.length} "Not paid" entries?`)) doApprove(unpaidToReview);
            }}>
              <Check /> Approve all not paid ({unpaidToReview.length})
            </button>
          )}
          {toReview.length > 0 && (
            <button className="btn btn-sm btn-dark" onClick={() => { setQueue(toReview.map((m) => m.id)); setViewIdx(0); }}>
              <Play /> Review one by one
            </button>
          )}
        </div>
      </div>

      <div className="dtable">
        <div className="toolbar">
          <div className="search">
            <Search />
            <input type="search" placeholder={`Search ${counts.all} members in ${mohalla.name}`} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="chips">
            <button className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>All <span>{counts.all}</span></button>
            {KPIS.map((k) => (
              <button key={k.key} className={'chip' + (filter === k.key ? ' on' : '')} onClick={() => setFilter(k.key)}>
                {k.label} <span>{counts[k.key]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="thead">
          <div>Member</div><div>ITS</div><div>Lawazam</div><div>Status</div><div>Proof</div><div>Action</div>
        </div>

        {shown.map((m) => {
          const thumb = m.proof_path ? links.thumb[m.proof_path] : undefined;
          const reviewable = matches(m, 'pending');
          return (
            <div key={m.id} className="trow">
              <div className="c-m">
                <div className="nm">
                  <b>{m.name}</b>
                  <span><span className="only-sm num">{m.its}</span>{m.mobile && <span className="num hide-sm">{m.mobile}</span>}</span>
                </div>
              </div>
              <div className="c-its">{m.its}</div>
              <div className="c-tags">
                <div><LawazamTag m={m} /></div>
                <div><StatusTag m={m} /></div>
              </div>
              <div className="c-p">
                {thumb && <img src={thumb} alt="" className="thumb" loading="lazy" decoding="async" width={40} height={40} onClick={() => openViewer(m.id)} />}
              </div>
              <div className="c-a">
                {reviewable && (
                  <>
                    <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => setRejectFor(m)}><Undo2 /> Send back</button>
                    <button className="btn btn-sm btn-accent" onClick={() => doApprove([m.id])}><Check /> Approve</button>
                  </>
                )}
                {m.status === 'approved' && (
                  <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setRejectFor(m)}>Send back</button>
                )}
                {m.status === 'open' && <span className="small faint">Waiting for incharge</span>}
                {m.status === 'rejected' && <span className="small faint">With incharge</span>}
              </div>
              {m.remark && m.status === 'rejected' && <div className="c-note remark">{m.remark}</div>}
              {reviewable && m.paid_other && <div className="c-note call">{callNote(m)}</div>}
            </div>
          );
        })}
        {shown.length === 0 && (
          <div className="empty"><Inbox /><b>{q ? 'No matches' : filter === 'pending' ? 'All caught up' : 'Nothing here'}</b>
            {q ? 'Try another name or ITS.' : filter === 'pending' ? 'New entries will appear here as incharges mark them.' : 'No members in this view.'}
          </div>
        )}
        <div className="tfoot">Showing {shown.length} of {counts.all} members</div>
      </div>

      {current && viewIdx !== null && (
        <div className="viewer">
          <div className="viewer-top">
            <button className="btn btn-ghost-dark icon-btn" onClick={() => setViewIdx(null)} aria-label="Close"><X /></button>
            <div className="who">
              <b>{current.name}</b>
              <span>ITS {current.its} &middot; {viewIdx + 1} of {queue.length}</span>
            </div>
            {fullUrl(current) && (
              <a className="btn btn-ghost-dark icon-btn" href={fullUrl(current)} target="_blank" rel="noreferrer" title="Open original"><ExternalLink /></a>
            )}
          </div>
          <div className="viewer-img">
            {fullUrl(current) ? (
              <img src={fullUrl(current)} alt="Payment screenshot" />
            ) : (
              <div className="none">{current.paid_other ? <><b>Paid other way</b><br />{callNote(current)}</> : current.paid === false ? <>Marked <b>Not paid</b><br />No screenshot needed</> : 'No screenshot'}</div>
            )}
            <button className="viewer-nav prev" disabled={viewIdx === 0} onClick={() => setViewIdx(viewIdx - 1)} aria-label="Previous"><ChevronLeft /></button>
            <button className="viewer-nav next" disabled={viewIdx + 1 >= queue.length} onClick={() => setViewIdx(viewIdx + 1)} aria-label="Next"><ChevronRight /></button>
          </div>
          <div className="viewer-meta"><LawazamTag m={current} /><StatusTag m={current} /></div>
          <div className="viewer-bottom">
            {matches(current, 'pending') ? (
              <>
                <button className="btn btn-ghost-dark" disabled={pending} onClick={() => setRejectFor(current)}><Undo2 /> Send back</button>
                <button className="btn btn-accent" onClick={() => doApprove([current.id], true)}><Check /> Approve</button>
              </>
            ) : (
              <button className="btn btn-ghost-dark" onClick={next}>Next <ChevronRight /></button>
            )}
          </div>
          <div className="viewer-hint">Enter approve &middot; R send back &middot; &larr; &rarr; move &middot; Esc close</div>
        </div>
      )}

      {rejectFor && (
        <div className="sheet-backdrop" onClick={() => setRejectFor(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Send back to incharge</h2>
            <p className="muted small">{rejectFor.name} &middot; ITS {rejectFor.its}</p>
            <div className="quick">
              {QUICK.map((r) => (
                <button key={r} className={'chip' + (remark === r ? ' on' : '')} onClick={() => setRemark(r)}>{r}</button>
              ))}
            </div>
            <textarea placeholder="Or write the reason" value={remark} onChange={(e) => setRemark(e.target.value)} rows={3} autoFocus />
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
