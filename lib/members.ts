import 'server-only';
import { db, Member } from './db';

export const MEMBER_COLS =
  'id, its, name, mobile, mohalla_id, paid, proof_path, status, remark, marked_at, submitted_at, reviewed_at';

/** Every member of a mohalla (filtering/search happens instantly in the browser). */
export async function listMembers(mohallaId: number): Promise<Member[]> {
  const out: Member[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data } = await db().from('members').select(MEMBER_COLS).eq('mohalla_id', mohallaId).order('name').range(from, from + page - 1);
    out.push(...((data ?? []) as Member[]));
    if (!data || data.length < page) break;
  }
  return out;
}
