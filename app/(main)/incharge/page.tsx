import { db, signedUrls } from '@/lib/db';
import { requireUser, allowedMohallaIds } from '@/lib/auth';
import { listMembers } from '@/lib/members';
import MohallaBoard from './MohallaBoard';

export default async function InchargePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [sp, user] = await Promise.all([searchParams, requireUser()]);
  const allowed = await allowedMohallaIds(user);

  let mq = db().from('mohallas').select('id, name').order('name');
  if (allowed !== 'all') mq = mq.in('id', allowed.length ? allowed : [-1]);
  const { data: mohallas } = await mq;

  if (!mohallas || mohallas.length === 0) {
    return (
      <>
        <div className="page-head"><div><h1>My Mohalla</h1></div></div>
        <div className="card empty">No mohalla is assigned to you yet.<br />Please contact the admin.</div>
      </>
    );
  }

  const mohalla = mohallas.find((x) => String(x.id) === sp.m) ?? mohallas[0];
  const members = await listMembers(mohalla.id);
  const urls = await signedUrls(members.map((m) => m.proof_path));

  return (
    <MohallaBoard
      key={mohalla.id}
      mohalla={mohalla}
      mohallas={mohallas}
      initialMembers={members}
      initialUrls={urls}
    />
  );
}
