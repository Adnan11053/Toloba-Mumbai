'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Check, X, ImagePlus, Lock, RotateCcw, Send, Upload } from 'lucide-react';
import type { Member, Status } from '@/lib/db';
import StatusTag from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import ImageViewer from '@/components/ImageViewer';
import { compressImage } from '@/lib/compress';
import { markMember, clearMark, submitMohalla } from './actions';

type Filter = 'all' | Status;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Not marked' },
  { key: 'draft', label: 'Ready to send' },
  { key: 'rejected', label: 'Sent back' },
  { key: 'submitted', label: 'With admin' },
  { key: 'approved', label: 'Verified' },
];

export default function MohallaBoard({
  mohalla, mohallas, initialMembers, initialUrls,
}: {
  mohalla: { id: number; name: string };
  mohallas: { id: number; name: string }[];
  initialMembers: Member[];
  initialUrls: Record<string, string>;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [urls, setUrls] = useState(initialUrls);
  const [filter, setFilter] = useState<Filter>(initialMembers.some((m) => m.status === 'rejected') ? 'rejected' : 'all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);
  const [sending, startSend] = useTransition();
  const { show, node: toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const pickFor = useRef<number | null>(null);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, open: 0, draft: 0, submitted: 0, approved: 0, rejected: 0 };
    for (const m of members) { c[m.status]++; c.all++; }
    return c;
  }, [members]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return members.filter((m) =>
      (filter === 'all' || m.status === filter) &&
      (!needle || m.name.toLowerCase().includes(needle) || m.its.includes(needle) || (m.mobile ?? '').includes(needle)));
  }, [members, filter, q]);

  const done = counts.approved + counts.submitted;
  const pct = counts.all ? Math.round((done / counts.all) * 100) : 0;

  function setBusyFor(id: number, on: boolean) {
    setBusy((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  }

  async function save(id: number, paid: boolean, file?: File) {
    setErrors((e) => ({ ...e, [id]: '' }));
    setBusyFor(id, true);
    try {
      const fd = new FormData();
      fd.set('id', String(id));
      fd.set('paid', paid ? 'yes' : 'no');
      if (file) {
        const blob = await compressImage(file);
        fd.set('proof', new File([blob], 'proof.jpg', { type: blob.type || 'image/jpeg' }));
      }
      const res = await markMember(fd);
      if (res.error || !res.member) {
        setErrors((e) => ({ ...e, [id]: res.error ?? 'Could not save' }));
      } else {
        const m = res.member;
        setMembers((list) => list.map((x) => (x.id === id ? m : x)));
        if (m.proof_path && res.url) setUrls((u) => ({ ...u, [m.proof_path!]: res.url! }));
      }
    } catch (e) {
      setErrors((er) => ({ ...er, [id]: (e as Error).message || 'Could not save' }));
    } finally {
      setBusyFor(id, false);
    }
  }

  async function clear(id: number) {
    setBusyFor(id, true);
    const res = await clearMark(id);
    setBusyFor(id, false);
    if (res.member) setMembers((list) => list.map((x) => (x.id === id ? res.member! : x)));
    else if (res.error) show(res.error, true);
  }

  function pickImage(id: number) {
    pickFor.current = id;
    fileRef.current?.click();
  }

  function sendAll() {
    if (!confirm(`Send ${counts.draft} entr${counts.draft === 1 ? 'y' : 'ies'} to admin? They will be locked after sending.`)) return;
    startSend(async () => {
      const res = await submitMohalla(mohalla.id);
      if (res.error) return show(res.error, true);
      const ids = new Set(res.ids);
      setMembers((list) => list.map((m) => (ids.has(m.id) ? { ...m, status: 'submitted' } : m)));
      show(`${ids.size} sent to admin`);
      if (filter === 'draft') setFilter('all');
    });
  }

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          const id = pickFor.current;
          e.target.value = '';
          if (f && id) save(id, true, f);
        }}
      />

      <div className="page-head">
        <div>
          <div className="eyebrow">My Mohalla</div>
          <h1>{mohalla.name}</h1>
          <p>{done} of {counts.all} sent &middot; {pct}% complete</p>
        </div>
        {mohallas.length > 1 && (
          <select
            value={mohalla.id}
            onChange={(e) => router.push(`/incharge?m=${e.target.value}`)}
            style={{ width: 'auto', minWidth: 200 }}
            aria-label="Choose mohalla"
          >
            {mohallas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        )}
      </div>

      <div className="progress" style={{ marginBottom: 18 }}>
        <i className="p-approved" style={{ width: `${(counts.approved / (counts.all || 1)) * 100}%` }} />
        <i className="p-submitted" style={{ width: `${(counts.submitted / (counts.all || 1)) * 100}%` }} />
        <i className="p-draft" style={{ width: `${(counts.draft / (counts.all || 1)) * 100}%` }} />
        <i className="p-rejected" style={{ width: `${(counts.rejected / (counts.all || 1)) * 100}%` }} />
      </div>

      {counts.rejected > 0 && filter !== 'rejected' && (
        <div className="alert alert-error">
          <RotateCcw />
          <div>
            {counts.rejected} entr{counts.rejected === 1 ? 'y was' : 'ies were'} sent back by admin.{' '}
            <a href="#" onClick={(e) => { e.preventDefault(); setFilter('rejected'); }}>Review now</a>
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="search">
          <Search />
          <input type="search" placeholder="Search name, ITS or mobile" value={q} onChange={(e) => setQ(e.target.value)} />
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
          const editable = m.status === 'open' || m.status === 'draft' || m.status === 'rejected';
          const isBusy = busy.has(m.id);
          const needsReupload = m.status === 'rejected' && m.paid;
          return (
            <div key={m.id} className={'member' + (isBusy ? ' is-busy' : '')}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
                {url ? (
                  <img src={url} alt="" className="thumb" loading="lazy" onClick={() => setViewing({ url, title: m.name })} />
                ) : (
                  <div className="thumb-empty">{m.paid ? <ImagePlus /> : null}</div>
                )}
                <div className="item-main">
                  <div className="item-title">{m.name}</div>
                  <div className="item-sub">
                    <span className="num">{m.its}</span>
                    {m.mobile && <a href={`tel:${m.mobile}`} className="num" style={{ textDecoration: 'none' }}>{m.mobile}</a>}
                    {m.status !== 'open' && <StatusTag status={m.status} />}
                  </div>
                </div>
              </div>

              <div className="member-actions">
                {editable ? (
                  <>
                    <div className="seg" role="group" aria-label="Lawazam">
                      <button
                        className={m.paid === true ? 'on-paid' : ''}
                        disabled={isBusy}
                        onClick={() => pickImage(m.id)}
                        title={m.paid ? 'Replace screenshot' : 'Paid - attach screenshot'}
                      >
                        <Check /> Paid
                      </button>
                      <button
                        className={m.paid === false ? 'on-unpaid' : ''}
                        disabled={isBusy || (m.paid === false && m.status === 'draft')}
                        onClick={() => save(m.id, false)}
                      >
                        <X /> Not paid
                      </button>
                    </div>
                    {needsReupload ? (
                      <button className="btn btn-sm btn-dark" disabled={isBusy} onClick={() => pickImage(m.id)}>
                        <Upload /> Re-upload
                      </button>
                    ) : m.status === 'draft' ? (
                      <button className="btn btn-sm btn-ghost" disabled={isBusy} onClick={() => clear(m.id)} title="Clear mark">
                        Undo
                      </button>
                    ) : null}
                  </>
                ) : (
                  <span className="lock"><Lock /> {m.paid ? 'Paid' : 'Not paid'} &middot; {m.status === 'approved' ? 'verified' : 'with admin'}</span>
                )}
              </div>

              {isBusy && <div className="row-error" style={{ color: 'var(--ink-3)' }}>Saving&hellip;</div>}
              {errors[m.id] && <div className="row-error">{errors[m.id]}</div>}
              {m.status === 'rejected' && m.remark && <div className="row-error remark">Admin: {m.remark}</div>}
            </div>
          );
        })}
        {shown.length === 0 && <div className="empty">{q ? 'No one matches your search.' : 'Nothing here.'}</div>}
      </div>

      {counts.draft > 0 && (
        <div className="actionbar">
          <div className="actionbar-inner">
            <div className="actionbar-text">
              <b>{counts.draft}</b> ready to send
              {counts.open > 0 && <span className="faint hide-sm"> &middot; {counts.open} not marked</span>}
            </div>
            <button className="btn btn-accent" onClick={sendAll} disabled={sending}>
              <Send /> {sending ? 'Sending...' : 'Send to admin'}
            </button>
          </div>
        </div>
      )}

      {viewing && <ImageViewer url={viewing.url} title={viewing.title} onClose={() => setViewing(null)} />}
      {toast}
    </>
  );
}
