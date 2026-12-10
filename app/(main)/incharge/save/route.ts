import { markMember } from '../actions';

// A plain endpoint (not a server action) so several saves can run at the same time.
export async function POST(req: Request) {
  const started = Date.now();
  const result = await markMember(await req.formData());
  return Response.json(result, { headers: { 'Server-Timing': `save;dur=${Date.now() - started}` } });
}
