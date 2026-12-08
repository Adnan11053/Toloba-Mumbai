import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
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
    <div style={{ maxWidth: 680 }}>
      <Link href="/admin" className="back"><ArrowLeft size={15} /> Verification</Link>
      <div className="page-head"><div><h1>Mohallas</h1><p>The Excel import also creates mohallas automatically.</p></div></div>

      <ActionForm action={addMohalla} className="card card-pad" resetOnOk>
        <div style={{ display: 'flex', gap: 10 }}>
          <input name="name" type="text" placeholder="New mohalla name" required />
          <button className="btn btn-dark" style={{ height: 44 }} type="submit">Add</button>
        </div>
      </ActionForm>

      <div className="section-title">{mohallas?.length ?? 0} mohallas</div>
      <div className="list">
        {(mohallas ?? []).map((m) => {
          const n = counts.get(m.id)?.total ?? 0;
          return (
            <div key={m.id} className="item" style={{ flexWrap: 'wrap' }}>
              <ActionForm action={renameMohalla} style={{ flex: 1, minWidth: 220 }}>
                <input type="hidden" name="id" value={m.id} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input name="name" type="text" defaultValue={m.name} />
                  <button className="btn" style={{ height: 44 }} type="submit">Save</button>
                </div>
              </ActionForm>
              <div className="item-side">
                <span className="small faint num">{n} members</span>
                {n === 0 && (
                  <ActionForm action={deleteMohalla} confirmText={`Delete ${m.name}?`}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="btn btn-sm btn-danger" type="submit">Delete</button>
                  </ActionForm>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
