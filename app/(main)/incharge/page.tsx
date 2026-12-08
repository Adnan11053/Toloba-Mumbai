import { MapPin } from 'lucide-react';
import { proofLinks } from '@/lib/db';
import { requireUser, myMohallas } from '@/lib/auth';
import { listMembers } from '@/lib/members';
import MohallaBoard from './MohallaBoard';

export default async function InchargePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const [sp, user] = await Promise.all([searchParams, requireUser()]);
  const wanted = Number(sp.m) || null;

  // Load the mohalla list and (when known) the members at the same time.
  const [mohallas, early] = await Promise.all([myMohallas(user), wanted ? listMembers(wanted) : Promise.resolve(null)]);

  if (mohallas.length === 0) {
    return (
      <>
        <div className="page-head"><div><h1>My Mohalla</h1></div></div>
        <div className="card empty"><MapPin /><b>No mohalla assigned yet</b>Please contact the admin to assign your mohalla.</div>
      </>
    );
  }

  const mohalla = mohallas.find((x) => x.id === wanted) ?? mohallas[0];
  const members = early && mohalla.id === wanted ? early : await listMembers(mohalla.id);
  const links = await proofLinks(members.map((m) => m.proof_path));

  return <MohallaBoard key={mohalla.id} mohalla={mohalla} mohallas={mohallas} initialMembers={members} initialLinks={links} />;
}
