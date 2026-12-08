import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, signedUrls, Status } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { listMembers } from '@/lib/members';
import { countsByMohalla, emptyCounts } from '@/lib/counts';
import Filters from '@/components/Filters';
import ReviewRow from './ReviewRow';
import ApproveAll from './ApproveAll';

const STATUSES: Status[] = ['open', 'draft', 'submitted', 'approved', 'rejected'];

export default async function MohallaReview({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ f?: string; q?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const mohallaId = Number(id);
  const { data: mohalla } = await db().from('mohallas').select('id, name').eq('id', mohallaId).maybeSingle();
  if (!mohalla) notFound();

  const counts = (await countsByMohalla([mohallaId])).get(mohallaId) ?? emptyCounts();
  const filter: Status | undefined =
    sp.f === 'all' ? undefined : STATUSES.includes(sp.f as Status) ? (sp.f as Status) : counts.submitted ? 'submitted' : undefined;
  const q = (sp.q ?? '').trim();
  const members = await listMembers(mohallaId, filter, q);
  const urls = await signedUrls(members.map((m) => m.proof_path));

  const awaiting = members.filter((m) => m.status === 'submitted');
  const awaitingUnpaid = awaiting.filter((m) => m.paid === false).map((m) => m.id);
  const base: Record<string, string> = q ? { q } : {};

  return (
    <>
      <p className="small"><Link href="/admin">&larr; All mohallas</Link></p>
      <h1>{mohalla.name}</h1>
      <p className="muted small">Open each screenshot, then Verify it or Send back with a remark. Sent back entries go to the incharge for re-upload.</p>

      <div className="stats">
        <div><b>{counts.total}</b><span>Members</span></div>
        <div><b>{counts.submitted}</b><span>Awaiting</span></div>
        <div><b>{counts.approved}</b><span>Verified</span></div>
        <div><b>{counts.rejected}</b><span>Sent back</span></div>
        <div><b>{counts.open + counts.draft}</b><span>Not yet sent</span></div>
      </div>

      <form method="get" className="row" style={{ marginBottom: 10 }}>
        {sp.f && <input type="hidden" name="f" value={sp.f} />}
        <div><input type="search" name="q" defaultValue={q} placeholder="Search name or ITS" /></div>
        <div className="shrink"><button type="submit">Search</button></div>
        <div className="shrink"><ApproveAll ids={awaitingUnpaid} label="Verify all 'Not paid'" /></div>
      </form>

      <Filters
        base={base}
        current={filter ?? 'all'}
        items={[
          { key: 'submitted', label: 'Awaiting', count: counts.submitted },
          { key: 'approved', label: 'Verified', count: counts.approved },
          { key: 'rejected', label: 'Sent back', count: counts.rejected },
          { key: 'draft', label: 'Not sent', count: counts.draft },
          { key: 'open', label: 'Not marked', count: counts.open },
          { key: 'all', label: 'All', count: counts.total },
        ]}
      />

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>ITS</th><th>Name</th><th>Lawazam</th><th>Screenshot</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <ReviewRow key={m.id} m={m} proofUrl={m.proof_path ? urls[m.proof_path] : undefined} />
            ))}
            {members.length === 0 && <tr><td colSpan={6} className="muted">Nothing here.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
