import type { Member } from '@/lib/db';

/** Lawazam tag: Paid / Not paid / No entry */
export function LawazamTag({ m }: { m: Pick<Member, 'status' | 'paid'> & { paid_other?: boolean } }) {
  if (m.status === 'open' || m.paid === null) return <span className="pill">No entry</span>;
  if (m.paid && m.paid_other) return <span className="pill pill-other">Paid other way</span>;
  return m.paid ? <span className="pill pill-paid">Paid</span> : <span className="pill pill-unpaid">Not paid</span>;
}

/** Approval tag: Pending / Approved / Sent back (nothing for no entry) */
export default function StatusTag({ m }: { m: Pick<Member, 'status'> }) {
  if (m.status === 'open') return null;
  if (m.status === 'approved') return <span className="pill pill-approved">Approved</span>;
  if (m.status === 'rejected') return <span className="pill pill-rejected">Sent back</span>;
  return <span className="pill pill-submitted">Pending approval</span>;
}
