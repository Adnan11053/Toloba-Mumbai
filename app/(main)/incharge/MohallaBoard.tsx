'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Check, X, ImagePlus, Lock, RotateCcw, Upload } from 'lucide-react';
import type { Member } from '@/lib/db';
import StatusTag, { LawazamTag } from '@/components/StatusTag';
import { useToast } from '@/components/Toast';
import ImageViewer from '@/components/ImageViewer';
import { compressImage } from '@/lib/compress';
import { matches, tagCounts, TagKey } from '@/lib/tags';
import { markMember, clearMark } from './actions';

const FILTERS: { key: TagKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'noentry', label: 'No entry' },
  { key: 'paid', label: 'Paid' },
  { key: 'unpaid', label: 'Not paid' },
  { key: 'rejected', label: 'Sent back' },
  { key: 'approved', label: 'Approved' },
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
  const [filter, setFilter] = useState<TagKey>(initialMembers.some((m) => m.status === 'rejected') ? 'rejected' : 'all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [viewing, setViewing] = useState<{ url: string; title: string } | null>(null);
  const { show, node: toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const pickFor = useRef<number | null>(null);

  const counts = useMemo(() => tagCounts(members), [members]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return members.filter((m) => matches(m, filter) &&
      (!n || m.name.toLowerCase().includes(n) || m.its.includes(n) || (m.mobile ?? '').includes(n)));
  }, [members, filter, q]);

  const entered = counts.all - counts.noentry;
  const w = (n: number) => `${counts.all ? (n / counts.all) * 100 : 0}%`;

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
        show(`${m.name.split(' ')[0]}: ${paid ? 'Paid' : 'Not paid'} · sent to admin`);
      }
    } catch (e) {
      setErrors((er) => ({ ...er, [id]: (e as Error).message || 'Could not save' }));
    } finally {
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
          <p>{entered} of {counts.all} entered &middot; {counts.approved} approved</p>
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
        <i className="p-approved" style={{ width: w(counts.approved) }} />
        <i className="p-submitted" style={{ width: w(counts.pending) }} />
        <i className="p-rejected" style={{ width: w(counts.rejected) }} />
      </div>

      {counts.rejected > 0 && filter !== 'rejected' && (
        <div className="alert alert-error">
          <RotateCcw />
          <div>
            {counts.rejected} entr{counts.rejected === 1 ? 'y was' : 'ies were'} sent back by admin.{' '}
            <a href="#" onClick={(e) => { e.preventDefault(); setFilter('rejected'); }}>Fix now</a>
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
          const locked = m.status === 'approved';
          const isBusy = busy.has(m.id);
          const needsReupload = m.status === 'rejected' && m.paid;
          const entered = m.status !== 'open';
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
                    <LawazamTag m={m} />
                    <StatusTag m={m} />
                  </div>
                </div>
              </div>

              <div className="member-actions">
                {!locked ? (
                  <>
                    <div className="seg" role="group" aria-label="Lawazam">
                      <button
                        className={entered && m.paid === true ? 'on-paid' : ''}
                        disabled={isBusy}
                        onClick={() => pickImage(m.id)}
                        title={m.paid ? 'Replace screenshot' : 'Paid - attach screenshot'}
                      >
                        <Check /> Paid
                      </button>
                      <button
                        className={entered && m.paid === false ? 'on-unpaid' : ''}
                        disabled={isBusy || (m.paid === false && m.status === 'submitted')}
                        onClick={() => save(m.id, false)}
                      >
                        <X /> Not paid
                      </button>
                    </div>
                    {needsReupload ? (
                      <button className="btn btn-sm btn-dark" disabled={isBusy} onClick={() => pickImage(m.id)}>
                        <Upload /> Re-upload
                      </button>
                    ) : m.status === 'submitted' ? (
                      <button className="btn btn-sm btn-ghost" disabled={isBusy} onClick={() => clear(m.id)} title="Remove entry">
                        Undo
                      </button>
                    ) : null}
                  </>
                ) : (
                  <span className="lock"><Lock /> Approved</span>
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

      <p className="small faint" style={{ marginTop: 14, textAlign: 'center' }}>
        Each entry goes to admin as soon as you mark it. You can change it until admin approves.
      </p>

      {viewing && <ImageViewer url={viewing.url} title={viewing.title} onClose={() => setViewing(null)} />}
      {toast}
    </>
  );
}
