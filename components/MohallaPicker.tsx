export default function MohallaPicker({
  mohallas, selected = [],
}: {
  mohallas: { id: number; name: string }[];
  selected?: number[];
}) {
  if (!mohallas.length) return <p className="small muted">No mohallas yet.</p>;
  return (
    <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #d6d6d0', padding: '6px 10px', background: '#fff' }}>
      {mohallas.map((m) => (
        <label key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, color: '#1c1c1c', margin: '3px 0' }}>
          <input type="checkbox" name="mohallas" value={m.id} defaultChecked={selected.includes(m.id)} />
          {m.name}
        </label>
      ))}
    </div>
  );
}
