import Link from 'next/link';

export default function Filters({
  base, current, items,
}: {
  base: Record<string, string>;
  current: string;
  items: { key: string; label: string; count?: number }[];
}) {
  return (
    <div className="filters">
      {items.map((it) => {
        const params = new URLSearchParams(base);
        if (it.key) params.set('f', it.key);
        return (
          <Link key={it.key || 'all'} href={'?' + params.toString()} className={current === it.key ? 'on' : ''}>
            {it.label}{it.count !== undefined ? ` (${it.count})` : ''}
          </Link>
        );
      })}
    </div>
  );
}
