import { fullLinks } from '@/lib/db';
import { currentUser } from '@/lib/auth';

// Full-size screenshot links, requested only when the admin opens the viewer.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== 'superadmin') return new Response('Not allowed', { status: 403 });
  const { paths } = (await req.json()) as { paths: string[] };
  return Response.json(await fullLinks((paths ?? []).slice(0, 20)));
}
