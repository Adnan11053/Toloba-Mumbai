import 'server-only';
import { db, Status } from './db';

export type Counts = Record<Status, number> & { total: number; paid: number; unpaid: number };

export function emptyCounts(): Counts {
  return { open: 0, draft: 0, submitted: 0, approved: 0, rejected: 0, total: 0, paid: 0, unpaid: 0 };
}

/** Status counts per mohalla. Uses the mohalla_stats() database function; falls back to scanning rows. */
export async function countsByMohalla(): Promise<Map<number, Counts>> {
  const out = new Map<number, Counts>();
  const { data, error } = await db().rpc('mohalla_stats');
  if (!error && data && (data.length === 0 || 'unpaid' in data[0])) {
    for (const r of data as Record<string, number>[]) {
      out.set(Number(r.mohalla_id), {
        total: Number(r.total), open: Number(r.open), draft: Number(r.draft), submitted: Number(r.submitted),
        approved: Number(r.approved), rejected: Number(r.rejected), paid: Number(r.paid), unpaid: Number(r.unpaid),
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
      if (r.status !== 'open' && r.paid === true) c.paid++;
      if (r.status !== 'open' && r.paid === false) c.unpaid++;
      out.set(r.mohalla_id, c);
    }
    if (!rows || rows.length < page) break;
  }
  return out;
}

export const isComplete = (c: Counts) => c.total > 0 && c.approved === c.total;
export const toReview = (c: Counts) => c.submitted + c.draft;
