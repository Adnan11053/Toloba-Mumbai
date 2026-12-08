import { notFound } from 'next/navigation';
import { db, signedUrls } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { listMembers } from '@/lib/members';
import ReviewBoard from './ReviewBoard';

export default async function MohallaReview({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }] = await Promise.all([params, requireAdmin()]);
  const mohallaId = Number(id);
  const [{ data: mohalla }, members] = await Promise.all([
    db().from('mohallas').select('id, name').eq('id', mohallaId).maybeSingle(),
    listMembers(mohallaId),
  ]);
  if (!mohalla) notFound();
  const urls = await signedUrls(members.map((m) => m.proof_path));
  return <ReviewBoard mohalla={mohalla} initialMembers={members} urls={urls} />;
}
