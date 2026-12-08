import type { Status } from '@/lib/db';

export const STATUS_LABEL: Record<Status, string> = {
  open: 'Not marked',
  draft: 'Ready to send',
  submitted: 'With admin',
  approved: 'Verified',
  rejected: 'Sent back',
};

export default function StatusTag({ status }: { status: Status }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABEL[status]}</span>;
}
