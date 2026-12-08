'use client';

import { useRouter } from 'next/navigation';
import { Download } from 'lucide-react';

export type MohallaOption = { id: number; name: string; total: number; approved: number; review: number; complete: boolean };

export default function MohallaSwitcher({
  section, pending, approved, selectedId,
}: {
  section: 'pending' | 'approved';
  pending: MohallaOption[];
  approved: MohallaOption[];
  selectedId: number | null;
}) {
  const router = useRouter();
  const list = section === 'approved' ? approved : pending;
  const needs = list.filter((o) => o.review > 0);
  const rest = list.filter((o) => o.review === 0);
  const label = (o: MohallaOption) =>
    `${o.name}  ·  ${o.approved}/${o.total} approved${o.review ? `  ·  ${o.review} to review` : ''}`;

  return (
    <>
      <div className="tabs" role="tablist">
        <button className={section === 'pending' ? 'on' : ''} onClick={() => router.push('/admin?s=pending')}>
          In progress <span>{pending.length}</span>
        </button>
        <button className={section === 'approved' ? 'on' : ''} onClick={() => router.push('/admin?s=approved')}>
          Approved <span>{approved.length}</span>
        </button>
      </div>

      <div className="switcher">
        {list.length > 0 && (
          <select
            aria-label="Mohalla"
            value={selectedId ?? ''}
            onChange={(e) => router.push(`/admin?m=${e.target.value}`)}
          >
            {needs.length > 0 && (
              <optgroup label="New entries to review">
                {needs.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
              </optgroup>
            )}
            {rest.length > 0 && (
              <optgroup label={section === 'approved' ? 'Fully approved' : 'Nothing new'}>
                {rest.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
              </optgroup>
            )}
          </select>
        )}
        {selectedId && (
          <a className="btn" href={`/admin/export?m=${selectedId}`} title="Download this mohalla as Excel">
            <Download /> <span className="hide-sm">This mohalla</span>
          </a>
        )}
        <a className="btn" href="/admin/export?all=1" title="Download all mohallas as Excel">
          <Download /> <span className="hide-sm">All mohallas</span><span className="only-sm">All</span>
        </a>
      </div>
    </>
  );
}
