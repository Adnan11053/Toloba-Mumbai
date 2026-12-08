import 'server-only';
import { db, Status } from './db';

export type Counts = Record<Status, number> & { total: number; paid: number };

export function emptyCounts(): Counts {
  return { open: 0, draft: 0, submitted: 0, approved: 0, rejected: 0, total: 0, paid: 0 };
}

/** Status counts per mohalla. Uses the mohalla_stats() database function; falls back to scanning rows. */
export async function countsByMohalla(): Promise<Map<number, Counts>> {
  const out = new Map<number, Counts>();
  const { data, error } = await db().rpc('mohalla_stats');
  if (!error && data) {
    for (const r of data as Record<string, number>[]) {
      out.set(Number(r.mohalla_id), {
        total: Number(r.total), open: Number(r.open), draft: Number(r.draft), submitted: Number(r.submitted),
        approved: Number(r.approved), rejected: Number(r.rejected), paid: Number(r.paid),
      });
    }
    return out;
  }
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data: rows } = await db().from('members').select('mohalla_id, status, paid').order('id').range(from, from + page - 1);
    for (const r of rows ?? []) {
      const c = out.get(r.mohalla_id) ?? emptyCounts();
      c[r.status as Status]++;
      c.total++;
      if (r.paid) c.paid++;
      out.set(r.mohalla_id, c);
    }
    if (!rows || rows.length < page) break;
  }
  return out;
}

export function countMembers(list: { status: Status; paid: boolean | null }[]): Counts {
  const c = emptyCounts();
  for (const m of list) { c[m.status]++; c.total++; if (m.paid) c.paid++; }
  return c;
}
