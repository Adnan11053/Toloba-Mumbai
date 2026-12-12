// Shared (client + server) helpers for the member tags and filters.
import type { Member } from './db';

export type TagKey = 'all' | 'noentry' | 'paid' | 'other' | 'unpaid' | 'pending' | 'approved' | 'rejected';

type Tagged = Pick<Member, 'status' | 'paid'> & { paid_other?: boolean };

export function matches(m: Tagged, key: TagKey) {
  switch (key) {
    case 'all': return true;
    case 'noentry': return m.status === 'open' || m.paid === null;
    case 'paid': return m.status !== 'open' && m.paid === true && !m.paid_other;
    case 'other': return m.status !== 'open' && m.paid === true && !!m.paid_other;
    case 'unpaid': return m.status !== 'open' && m.paid === false;
    case 'pending': return m.status === 'submitted' || m.status === 'draft';
    case 'approved': return m.status === 'approved';
    case 'rejected': return m.status === 'rejected';
  }
}

export type TagCounts = Record<TagKey, number>;

export function tagCounts(list: Tagged[]): TagCounts {
  const c: TagCounts = { all: 0, noentry: 0, paid: 0, other: 0, unpaid: 0, pending: 0, approved: 0, rejected: 0 };
  for (const m of list) {
    for (const k of Object.keys(c) as TagKey[]) if (matches(m, k)) c[k]++;
  }
  return c;
}

export function lawazamLabel(m: Tagged) {
  if (m.status === 'open' || m.paid === null) return 'No entry';
  return m.paid ? (m.paid_other ? 'Paid other way' : 'Paid') : 'Not paid';
}

export function approvalLabel(m: Pick<Member, 'status'>) {
  return m.status === 'approved' ? 'Approved'
    : m.status === 'rejected' ? 'Sent back'
    : m.status === 'open' ? '-'
    : 'Pending approval';
}
