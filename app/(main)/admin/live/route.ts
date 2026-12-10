import { proofLinks } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { listMembers } from '@/lib/members';

// Polled for new entries. Kept apart from server actions so it never delays Approve / Send back.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== 'superadmin') return new Response('Not allowed', { status: 403 });
  const { mohallaId, known } = (await req.json()) as { mohallaId: number; known: string[] };
  const members = await listMembers(Number(mohallaId));
  const have = new Set(known);
  const links = await proofLinks(members.map((m) => m.proof_path).filter((p) => p && !have.has(p)));
  return Response.json({ members, links });
}
