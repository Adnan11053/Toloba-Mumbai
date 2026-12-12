import Link from 'next/link';
import { FileSpreadsheet } from 'lucide-react';
import { db, proofLinks } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { countsByMohalla, emptyCounts, isComplete, toReview } from '@/lib/counts';
import { listMembers, withMarkers } from '@/lib/members';
import AdminView, { MohallaOption } from './AdminView';

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ m?: string; s?: string }> }) {
  const [sp] = await Promise.all([searchParams, requireAdmin()]);
  const wanted = Number(sp.m) || null;

  // Mohallas, counts and (if a mohalla is in the link) its members all load together.
  const [{ data: mohallas }, counts, early] = await Promise.all([
    db().from('mohallas').select('id, name').order('name'),
    countsByMohalla(),
    wanted ? listMembers(wanted) : Promise.resolve(null),
  ]);

  if (!mohallas?.length) {
    return (
      <>
        <div className="page-head"><div><div className="eyebrow">Review</div><h1>Verification</h1></div></div>
        <div className="card empty">
          <FileSpreadsheet /><b>No members yet</b>Import your member list to get started.<br />
          <Link href="/admin/import" className="btn btn-dark" style={{ marginTop: 16 }}>Import members</Link>
        </div>
      </>
    );
  }

  const options: MohallaOption[] = mohallas.map((m) => {
    const c = counts.get(m.id) ?? emptyCounts();
    return { id: m.id, name: m.name, total: c.total, approved: c.approved, review: toReview(c), complete: isComplete(c) };
  });

  const requested = options.find((o) => o.id === wanted);
  const section: 'pending' | 'approved' = requested ? (requested.complete ? 'approved' : 'pending') : sp.s === 'approved' ? 'approved' : 'pending';
  const pool = options.filter((o) => o.complete === (section === 'approved'));
  const selected = requested ?? [...pool].sort((a, b) => b.review - a.review || a.name.localeCompare(b.name))[0] ?? null;

  let members = null;
  let links = null;
  if (selected) {
    members = await withMarkers(early && selected.id === wanted ? early : await listMembers(selected.id));
    links = await proofLinks(members.map((m) => m.proof_path), false);
  }

  return (
    <AdminView
      key={section}
      section={section}
      options={options}
      selectedId={selected?.id ?? null}
      members={members}
      links={links}
    />
  );
}
