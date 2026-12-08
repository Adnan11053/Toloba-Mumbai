import { Status } from '@/lib/db';

const LABEL: Record<Status, string> = {
  open: 'Not marked',
  draft: 'Not sent',
  submitted: 'Awaiting verification',
  approved: 'Verified',
  rejected: 'Sent back',
};

export default function StatusTag({ status }: { status: Status }) {
  return <span className={`tag tag-${status}`}>{LABEL[status]}</span>;
}
