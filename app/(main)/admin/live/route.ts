import { proofLinks } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { listMembers, withMarkers } from '@/lib/members';

// Polled for new entries (and used to switch mohalla). Kept apart from server actions so it never delays Approve / Send back.
// Only small thumbnails are signed here; full screenshots are fetched on demand from /admin/proof.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== 'superadmin') return new Response('Not allowed', { status: 403 });
  const { mohallaId, known } = (await req.json()) as { mohallaId: number; known?: string[] };
  const members = await withMarkers(await listMembers(Number(mohallaId)));
  const have = new Set(known ?? []);
  const links = await proofLinks(members.map((m) => m.proof_path).filter((p) => p && !have.has(p)), false);
  return Response.json({ members, links });
}
