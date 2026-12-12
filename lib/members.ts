import 'server-only';
import { db, Member } from './db';

export const MEMBER_COLS =
  'id, its, name, mobile, mohalla_id, paid, paid_other, proof_path, status, remark, marked_at, submitted_at, reviewed_at';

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

/** Adds who marked each "paid other way" entry, so admin knows which incharge to call. */
export async function withMarkers(members: Member[]): Promise<Member[]> {
  const ids = members.filter((m) => m.paid_other && m.status !== 'open').map((m) => m.id);
  if (!ids.length) return members;
  const { data } = await db().from('members').select('id, marker:app_users!marked_by(name, its)').in('id', ids);
  const by = new Map<number, { name: string; its: string } | null>();
  for (const r of (data ?? []) as unknown as { id: number; marker: { name: string; its: string } | null }[]) by.set(r.id, r.marker);
  return members.map((m) => {
    const k = by.get(m.id);
    return k ? { ...m, marker_name: k.name, marker_its: k.its } : m;
  });
}
