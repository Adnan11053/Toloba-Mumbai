import 'server-only';
import { db, Status } from './db';

export type Counts = Record<Status, number> & { total: number; paid: number };

export function emptyCounts(): Counts {
  return { open: 0, draft: 0, submitted: 0, approved: 0, rejected: 0, total: 0, paid: 0 };
}

/** Status counts per mohalla (fetched in pages so large lists are fully counted). */
export async function countsByMohalla(mohallaIds?: number[]): Promise<Map<number, Counts>> {
  const out = new Map<number, Counts>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    let q = db().from('members').select('mohalla_id, status, paid').order('id').range(from, from + page - 1);
    if (mohallaIds) q = q.in('mohalla_id', mohallaIds);
    const { data } = await q;
    for (const r of data ?? []) {
      const c = out.get(r.mohalla_id) ?? emptyCounts();
      c[r.status as Status]++;
      c.total++;
      if (r.paid) c.paid++;
      out.set(r.mohalla_id, c);
    }
    if (!data || data.length < page) break;
  }
  return out;
}
