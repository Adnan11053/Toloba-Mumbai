import 'server-only';
import { db, Member, Status } from './db';

const COLS = 'id, its, name, mobile, mohalla_id, paid, proof_path, status, remark, marked_at, submitted_at, reviewed_at';

export async function listMembers(mohallaId: number, status?: Status, q?: string): Promise<Member[]> {
  const out: Member[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    let query = db().from('members').select(COLS).eq('mohalla_id', mohallaId).order('name').range(from, from + page - 1);
    if (status) query = query.eq('status', status);
    if (q) {
      const safe = q.replace(/[%,()]/g, ' ').trim();
      if (safe) query = query.or(`name.ilike.%${safe}%,its.ilike.%${safe}%`);
    }
    const { data } = await query;
    out.push(...((data ?? []) as Member[]));
    if (!data || data.length < page) break;
  }
  return out;
}
