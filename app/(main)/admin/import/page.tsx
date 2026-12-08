import { Download } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import ImportForm from './ImportForm';

export default async function ImportPage() {
  await requireAdmin();
  return (
    <div style={{ maxWidth: 680 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Manage</div>
          <h1>Import members</h1>
          <p>Upload the full member list from Excel. One row per member.</p>
        </div>
        <a className="btn btn-sm" href="/admin/import/template"><Download /> Template</a>
      </div>

      <ImportForm />

      <div className="section-title">Columns</div>
      <div className="card card-pad">
        <table className="kv">
          <tbody>
            <tr><td>ITS</td><td className="muted">Required. 8 digits. Used to match members, so importing again updates rather than duplicates.</td></tr>
            <tr><td>Name</td><td className="muted">Required.</td></tr>
            <tr><td>Mohalla</td><td className="muted">Required. New mohallas are created automatically.</td></tr>
            <tr><td>Mobile</td><td className="muted">Optional. Incharges can tap to call.</td></tr>
          </tbody>
        </table>
        <p className="small faint" style={{ marginTop: 12 }}>
          Importing never clears lawazam marks. After importing, create incharges in{' '}
          <a href="/admin/users/new">Users &rarr; Add user</a> and tick their mohallas. They will see every member of those mohallas.
        </p>
      </div>
    </div>
  );
}
