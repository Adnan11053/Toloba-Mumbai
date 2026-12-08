import Link from 'next/link';
import { db, signedUrls, Status } from '@/lib/db';
import { requireUser, allowedMohallaIds } from '@/lib/auth';
import { listMembers } from '@/lib/members';
import { countsByMohalla, emptyCounts } from '@/lib/counts';
import Filters from '@/components/Filters';
import MemberRow from './MemberRow';
import SubmitButton from './SubmitButton';

const STATUSES: Status[] = ['open', 'draft', 'rejected', 'submitted', 'approved'];

export default async function InchargePage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; f?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireUser();
  const allowed = await allowedMohallaIds(user);

  let mq = db().from('mohallas').select('id, name').order('name');
  if (allowed !== 'all') mq = mq.in('id', allowed.length ? allowed : [-1]);
  const { data: mohallas } = await mq;

  if (!mohallas || mohallas.length === 0) {
    return (
      <>
        <h1>My Mohalla</h1>
        <div className="msg msg-warn">No mohalla is assigned to you yet. Please contact the admin.</div>
      </>
    );
  }

  const mohalla = mohallas.find((x) => String(x.id) === sp.m) ?? mohallas[0];
  const filter = STATUSES.includes(sp.f as Status) ? (sp.f as Status) : undefined;
  const q = (sp.q ?? '').trim();

  const [members, countsMap] = await Promise.all([
    listMembers(mohalla.id, filter, q),
    countsByMohalla([mohalla.id]),
  ]);
  const c = countsMap.get(mohalla.id) ?? emptyCounts();
  const urls = await signedUrls(members.map((m) => m.proof_path));
  const base: Record<string, string> = { m: String(mohalla.id) };
  if (q) base.q = q;

  return (
    <>
      <div className="row" style={{ alignItems: 'center', marginBottom: 12 }}>
        <div>
          <h1>{mohalla.name}</h1>
          <p className="muted small">Mark each member as paid or not paid. For paid, attach the payment screenshot. Then send to admin.</p>
        </div>
        {mohallas.length > 1 && (
          <form className="shrink" method="get">
            <label>Mohalla</label>
            <select name="m" defaultValue={mohalla.id} style={{ width: 220 }}>
              {mohallas.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>{' '}
            <button type="submit" className="btn-small">Open</button>
          </form>
        )}
      </div>

      <div className="stats">
        <div><b>{c.total}</b><span>Members</span></div>
        <div><b>{c.open}</b><span>Not marked</span></div>
        <div><b>{c.draft}</b><span>Marked, not sent</span></div>
        <div><b>{c.rejected}</b><span>Sent back</span></div>
        <div><b>{c.submitted}</b><span>With admin</span></div>
        <div><b>{c.approved}</b><span>Verified</span></div>
      </div>

      {c.rejected > 0 && (
        <div className="msg msg-error">
          {c.rejected} entr{c.rejected === 1 ? 'y was' : 'ies were'} sent back by admin.{' '}
          <Link href={`?m=${mohalla.id}&f=rejected`}>Show them</Link> and correct them, then send again.
        </div>
      )}

      <div className="box row" style={{ alignItems: 'center' }}>
        <div className="small">
          <b>{c.draft}</b> marked entr{c.draft === 1 ? 'y is' : 'ies are'} ready to send.
          {c.open > 0 && <> {c.open} member{c.open === 1 ? '' : 's'} still not marked.</>}
        </div>
        <div className="shrink"><SubmitButton mohallaId={mohalla.id} count={c.draft} /></div>
      </div>

      <form method="get" className="row" style={{ marginBottom: 10 }}>
        <input type="hidden" name="m" value={mohalla.id} />
        {filter && <input type="hidden" name="f" value={filter} />}
        <div><input type="search" name="q" defaultValue={q} placeholder="Search name or ITS" /></div>
        <div className="shrink"><button type="submit">Search</button></div>
      </form>

      <Filters
        base={base}
        current={filter ?? ''}
        items={[
          { key: '', label: 'All', count: c.total },
          { key: 'open', label: 'Not marked', count: c.open },
          { key: 'draft', label: 'Not sent', count: c.draft },
          { key: 'rejected', label: 'Sent back', count: c.rejected },
          { key: 'submitted', label: 'With admin', count: c.submitted },
          { key: 'approved', label: 'Verified', count: c.approved },
        ]}
      />

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>ITS</th><th>Name</th><th>Status</th><th>Proof</th><th>Lawazam</th></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <MemberRow key={m.id} m={m} proofUrl={m.proof_path ? urls[m.proof_path] : undefined} />
            ))}
            {members.length === 0 && (
              <tr><td colSpan={5} className="muted">No members here.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
