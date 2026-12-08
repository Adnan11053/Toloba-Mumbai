export default function MohallaPicker({
  mohallas, selected = [],
}: {
  mohallas: { id: number; name: string }[];
  selected?: number[];
}) {
  if (!mohallas.length) return <p className="small faint">No mohallas yet.</p>;
  return (
    <div className="picker">
      {mohallas.map((m) => (
        <label key={m.id}>
          <input type="checkbox" name="mohallas" value={m.id} defaultChecked={selected.includes(m.id)} />
          {m.name}
        </label>
      ))}
    </div>
  );
}
