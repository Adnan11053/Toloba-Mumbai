'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Check, X, Lock, RotateCcw, Upload, Users, ImageOff } from 'lucide-react';
import type { Member, ProofLinks } from '@/lib/db';
import StatusTag, { LawazamTag } from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import ImageViewer from '@/components/ImageViewer';
import { compressImage, makeThumb } from '@/lib/compress';
import { matches, tagCounts, TagKey } from '@/lib/tags';
import { clearMark, type MarkResult } from './actions';

const KPIS: { key: TagKey; label: string; color: string }[] = [
  { key: 'noentry', label: 'No entry', color: '#c4c4cc' },
  { key: 'paid', label: 'Paid', color: '#0b6b4f' },
  { key: 'unpaid', label: 'Not paid', color: '#c08a2b' },
  { key: 'approved', label: 'Approved', color: '#0b6b4f' },
];
const FILTERS: { key: TagKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'noentry', label: 'No entry' },
  { key: 'paid', label: 'Paid' },
  { key: 'other', label: 'Other way' },
  { key: 'unpaid', label: 'Not paid' },
  { key: 'pending', label: 'With admin' },
  { key: 'rejected', label: 'Sent back' },
  { key: 'approved', label: 'Approved' },
];

export default function MohallaBoard({
  mohalla, mohallas, initialMembers, initialLinks,
}: {
  mohalla: { id: number; name: string };
  mohallas: { id: number; name: string }[];
  initialMembers: Member[];
  initialLinks: ProofLinks;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [links, setLinks] = useState(initialLinks);
  const [filter, setFilter] = useState<TagKey>(initialMembers.some((m) => m.status === 'rejected') ? 'rejected' : 'all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);
  const { show, node: toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const pickFor = useRef<number | null>(null);
  // Local copy of a just-picked screenshot, shown while it uploads.
  const [preview, setPreview] = useState<Record<number, string>>({});

  // Warn before closing the tab while something is still saving.
  useEffect(() => {
    if (!busy.size) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const counts = useMemo(() => tagCounts(members), [members]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return members.filter((m) => matches(m, filter) &&
      (!n || m.name.toLowerCase().includes(n) || m.its.includes(n) || (m.mobile ?? '').includes(n)));
  }, [members, filter, q]);

  const entered = counts.all - counts.noentry;
  const pct = counts.all ? Math.round((entered / counts.all) * 100) : 0;
  const w = (n: number) => `${counts.all ? (n / counts.all) * 100 : 0}%`;

  function setBusyFor(id: number, on: boolean) {
    setBusy((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  }

  async function save(id: number, paid: boolean, file?: File, other = false) {
    const before = members.find((x) => x.id === id);
    if (!before) return;
    setErrors((e) => ({ ...e, [id]: '' }));
    setBusyFor(id, true);
    // Update the row immediately.
    setMembers((list) => list.map((x) => (x.id === id ? { ...x, paid, paid_other: other, status: 'submitted' } : x)));
    if (file) setPreview((p) => ({ ...p, [id]: URL.createObjectURL(file) }));
    try {
      const fd = new FormData();
      fd.set('id', String(id));
      fd.set('paid', paid ? 'yes' : 'no');
      if (other) fd.set('other', 'yes');
      if (file) {
        const full = await compressImage(file, 1440, 0.72);
        const thumb = await makeThumb(full);
        fd.set('proof', new File([full], 'proof.jpg', { type: full.type || 'image/jpeg' }));
        fd.set('thumb', new File([thumb], 'thumb.jpg', { type: 'image/jpeg' }));
      }
      const response = await fetch('/incharge/save', { method: 'POST', body: fd });
      const res: MarkResult = await response.json().catch(() => ({ error: 'Could not save. Sign in again and retry.' }));
      if (res.error || !res.member) throw new Error(res.error ?? 'Could not save');
      const m = res.member;
      setMembers((list) => list.map((x) => (x.id === id ? m : x)));
      if (m.proof_path) {
        const p = m.proof_path;
        setLinks((l) => ({
          full: res.url ? { ...l.full, [p]: res.url } : l.full,
          thumb: res.thumb ? { ...l.thumb, [p]: res.thumb } : l.thumb,
        }));
      }
      show(`${m.name.split(' ')[0]} marked ${other ? 'paid other way' : paid ? 'paid' : 'not paid'} · sent to admin`);
    } catch (e) {
      const message = (e as Error).message || 'Could not save';
      setMembers((list) => list.map((x) => (x.id === id ? before : x)));
      setErrors((er) => ({ ...er, [id]: message }));
      show(`${before.name.split(' ')[0]}: not saved`, true);
    } finally {
      setPreview((p) => { const n = { ...p }; delete n[id]; return n; });
      setBusyFor(id, false);
    }
  }

  async function clear(id: number) {
    if (!confirm('Remove this entry? It will go back to "No entry".')) return;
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
          <p>{entered} of {counts.all} members entered &middot; {pct}% done</p>
        </div>
        {mohallas.length > 1 && (
          <select
            value={mohalla.id}
            onChange={(e) => router.push(`/incharge?m=${e.target.value}`)}
            style={{ width: 'auto', minWidth: 220 }}
            aria-label="Choose mohalla"
          >
            {mohallas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        )}
      </div>

      <div className="kpis four">
        {KPIS.map((k) => (
          <button key={k.key} className={'kpi' + (filter === k.key ? ' sel' : '')} onClick={() => setFilter(filter === k.key ? 'all' : k.key)}>
            <div className="kpi-label"><i style={{ background: k.color }} />{k.label}</div>
            <div className="kpi-value">{counts[k.key]}</div>
          </button>
        ))}
      </div>

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="progress">
          <i className="p-approved" style={{ width: w(counts.approved) }} />
          <i className="p-submitted" style={{ width: w(counts.pending) }} />
          <i className="p-rejected" style={{ width: w(counts.rejected) }} />
        </div>
        <div className="legend">
          <span><i style={{ background: 'var(--brand)' }} />Approved {counts.approved}</span>
          <span><i style={{ background: '#7aa0e6' }} />With admin {counts.pending}</span>
          <span><i style={{ background: '#e0625a' }} />Sent back {counts.rejected}</span>
          <span><i style={{ background: '#ececef' }} />No entry {counts.noentry}</span>
        </div>
      </div>

      {counts.rejected > 0 && filter !== 'rejected' && (
        <div className="alert alert-error">
          <RotateCcw />
          <div>
            {counts.rejected} entr{counts.rejected === 1 ? 'y was' : 'ies were'} sent back by admin.{' '}
            <a href="#" onClick={(e) => { e.preventDefault(); setFilter('rejected'); }}>Review and fix</a>
          </div>
        </div>
      )}

      <div className="dtable">
        <div className="toolbar">
          <div className="search">
            <Search />
            <input type="search" placeholder="Search by name, ITS or mobile" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="chips">
            {FILTERS.map((f) => (
              <button key={f.key} className={'chip' + (filter === f.key ? ' on' : '')} onClick={() => setFilter(f.key)}>
                {f.label} <span>{counts[f.key]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="thead">
          <div>Member</div><div>ITS</div><div>Lawazam</div><div>Status</div><div>Proof</div><div>Mark</div>
        </div>

        {shown.map((m) => {
          const thumb = preview[m.id] ?? (m.proof_path ? links.thumb[m.proof_path] : undefined);
          const full = preview[m.id] ?? (m.proof_path ? links.full[m.proof_path] ?? thumb : undefined);
          const locked = m.status === 'approved';
          const isBusy = busy.has(m.id);
          const needsReupload = m.status === 'rejected' && m.paid && !m.paid_other;
          const entered = m.status !== 'open';
          return (
            <div key={m.id} className="trow">
              <div className="c-m">
                <div className="nm">
                  <b>{m.name}</b>
                  <span>
                    <span className="only-sm num">{m.its}</span>
                    {m.mobile && <a href={`tel:${m.mobile}`} className="num">{m.mobile}</a>}
                  </span>
                </div>
              </div>
              <div className="c-its">{m.its}</div>
              <div className="c-tags">
                <div><LawazamTag m={m} /></div>
                <div><StatusTag m={m} /></div>
              </div>
              <div className="c-p">
                {thumb ? (
                  <img src={thumb} alt="" className="thumb" loading="lazy" decoding="async" width={40} height={40}
                    onClick={() => full && setViewing({ url: full, title: m.name })} />
                ) : m.paid && !m.paid_other && entered ? (
                  <div className="thumb-empty" title="No screenshot"><ImageOff /></div>
                ) : null}
              </div>
              <div className="c-a">
                {!locked ? (
                  <>
                    <div className="seg" role="group" aria-label="Lawazam">
                      <button className={entered && m.paid === true && !m.paid_other ? 'on-paid' : ''} disabled={isBusy}
                        onClick={() => pickImage(m.id)} title={m.paid ? 'Replace screenshot' : 'Paid - attach screenshot'}>
                        <Check /> Paid
                      </button>
                      <button className={entered && m.paid_other ? 'on-paid' : ''}
                        disabled={isBusy || (!!m.paid_other && m.status === 'submitted')} onClick={() => save(m.id, true, undefined, true)}
                        title="Paid without a screenshot (cash, bank transfer...). Admin will call you to confirm.">
                        Other way
                      </button>
                      <button className={entered && m.paid === false ? 'on-unpaid' : ''}
                        disabled={isBusy || (m.paid === false && m.status === 'submitted')} onClick={() => save(m.id, false)}>
                        <X /> Not paid
                      </button>
                    </div>
                    {needsReupload ? (
                      <button className="btn btn-sm btn-dark" disabled={isBusy} onClick={() => pickImage(m.id)}><Upload /> Re-upload</button>
                    ) : m.status === 'submitted' ? (
                      <button className="btn btn-sm btn-ghost" disabled={isBusy} onClick={() => clear(m.id)}>Undo</button>
                    ) : null}
                  </>
                ) : (
                  <span className="lock"><Lock /> Approved</span>
                )}
              </div>
              {isBusy && <div className="c-note wait">{preview[m.id] ? 'Uploading screenshot' : 'Saving'}&hellip;</div>}
              {errors[m.id] && <div className="c-note err">{errors[m.id]}</div>}
              {m.status === 'rejected' && m.remark && <div className="c-note remark">Admin: {m.remark}</div>}
            </div>
          );
        })}
        {shown.length === 0 && (
          <div className="empty"><Users /><b>{q ? 'No matches' : 'Nothing here'}</b>{q ? 'Try another name or ITS.' : 'No members in this view.'}</div>
        )}
        <div className="tfoot">Each entry reaches admin as soon as you mark it. You can change it until admin approves.</div>
      </div>

      {viewing && <ImageViewer url={viewing.url} title={viewing.title} onClose={() => setViewing(null)} />}
      {toast}
    </>
  );
}
