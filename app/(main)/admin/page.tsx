import Link from 'next/link';
import { db, signedUrls } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { countsByMohalla, emptyCounts, isComplete, toReview } from '@/lib/counts';
import { listMembers } from '@/lib/members';
import MohallaSwitcher, { MohallaOption } from './MohallaSwitcher';
import ReviewBoard from './ReviewBoard';

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ m?: string; s?: string }> }) {
  const [sp] = await Promise.all([searchParams, requireAdmin()]);
  const [{ data: mohallas }, counts] = await Promise.all([
    db().from('mohallas').select('id, name').order('name'),
    countsByMohalla(),
  ]);

  if (!mohallas?.length) {
    return (
      <>
        <div className="page-head"><div><div className="eyebrow">Admin</div><h1>Verification</h1></div></div>
        <div className="card empty">
          No mohallas yet.<br />
          <Link href="/admin/import" className="btn btn-dark" style={{ marginTop: 14 }}>Import member list</Link>
        </div>
      </>
    );
  }

  const options: MohallaOption[] = mohallas.map((m) => {
    const c = counts.get(m.id) ?? emptyCounts();
    return { id: m.id, name: m.name, total: c.total, approved: c.approved, review: toReview(c), complete: isComplete(c) };
  });
  const pendingOpts = options.filter((o) => !o.complete);
  const approvedOpts = options.filter((o) => o.complete);

  const requested = options.find((o) => String(o.id) === sp.m);
  const section: 'pending' | 'approved' = requested ? (requested.complete ? 'approved' : 'pending') : sp.s === 'approved' ? 'approved' : 'pending';
  const pool = section === 'approved' ? approvedOpts : pendingOpts;
  const selected = requested ?? [...pool].sort((a, b) => b.review - a.review)[0];

  let board = null;
  if (selected) {
    const members = await listMembers(selected.id);
    const urls = await signedUrls(members.map((m) => m.proof_path));
    board = <ReviewBoard key={selected.id} mohalla={{ id: selected.id, name: selected.name }} initialMembers={members} initialUrls={urls} />;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Admin</div>
          <h1>Verification</h1>
        </div>
        <Link href="/admin/mohallas" className="btn btn-sm btn-ghost">Manage mohallas</Link>
      </div>

      <MohallaSwitcher
        section={section}
        pending={pendingOpts}
        approved={approvedOpts}
        selectedId={selected?.id ?? null}
      />

      {board ?? (
        <div className="card empty">
          {section === 'approved' ? 'No mohalla is fully approved yet.' : 'Every mohalla is fully approved.'}
        </div>
      )}
    </>
  );
}
