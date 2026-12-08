import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { countsByMohalla } from '@/lib/counts';
import ActionForm from '@/components/ActionForm';
import { addMohalla, renameMohalla, deleteMohalla } from './actions';

export default async function MohallasPage() {
  await requireAdmin();
  const [{ data: mohallas }, counts] = await Promise.all([
    db().from('mohallas').select('id, name').order('name'),
    countsByMohalla(),
  ]);
  return (
    <>
      <h1>Mohallas</h1>
      <p className="muted small">Mohallas are also created automatically by the Excel import.</p>
      <ActionForm action={addMohalla} className="box">
        <div className="row">
          <div className="field"><label>New mohalla name</label><input name="name" type="text" required /></div>
          <div className="field shrink"><button className="btn-primary" type="submit">Add</button></div>
        </div>
      </ActionForm>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th className="num">Members</th><th></th></tr></thead>
          <tbody>
            {(mohallas ?? []).map((m) => (
              <tr key={m.id}>
                <td>
                  <ActionForm action={renameMohalla} style={{ display: 'flex', gap: 6 }}>
                    <input type="hidden" name="id" value={m.id} />
                    <span style={{ display: 'flex', gap: 6 }}>
                      <input name="name" type="text" defaultValue={m.name} style={{ maxWidth: 320 }} />
                      <button className="btn-small" type="submit">Rename</button>
                    </span>
                  </ActionForm>
                </td>
                <td className="num">{counts.get(m.id)?.total ?? 0}</td>
                <td>
                  <ActionForm action={deleteMohalla} confirmText={`Delete ${m.name}?`}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="btn-small btn-danger" type="submit">Delete</button>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
