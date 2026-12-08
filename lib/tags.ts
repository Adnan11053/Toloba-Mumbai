// Shared (client + server) helpers for the member tags and filters.
import type { Member } from './db';

export type TagKey = 'all' | 'noentry' | 'paid' | 'unpaid' | 'pending' | 'approved' | 'rejected';

export function matches(m: Pick<Member, 'status' | 'paid'>, key: TagKey) {
  switch (key) {
    case 'all': return true;
    case 'noentry': return m.status === 'open' || m.paid === null;
    case 'paid': return m.status !== 'open' && m.paid === true;
    case 'unpaid': return m.status !== 'open' && m.paid === false;
    case 'pending': return m.status === 'submitted' || m.status === 'draft';
    case 'approved': return m.status === 'approved';
    case 'rejected': return m.status === 'rejected';
  }
}

export type TagCounts = Record<TagKey, number>;

export function tagCounts(list: Pick<Member, 'status' | 'paid'>[]): TagCounts {
  const c: TagCounts = { all: 0, noentry: 0, paid: 0, unpaid: 0, pending: 0, approved: 0, rejected: 0 };
  for (const m of list) {
    for (const k of Object.keys(c) as TagKey[]) if (matches(m, k)) c[k]++;
  }
  return c;
}

export function lawazamLabel(m: Pick<Member, 'status' | 'paid'>) {
  if (m.status === 'open' || m.paid === null) return 'No entry';
  return m.paid ? 'Paid' : 'Not paid';
}

export function approvalLabel(m: Pick<Member, 'status'>) {
  return m.status === 'approved' ? 'Approved'
    : m.status === 'rejected' ? 'Sent back'
    : m.status === 'open' ? '-'
    : 'Pending approval';
}
