import { requireAdmin } from '@/lib/auth';
import ImportForm from './ImportForm';

export default async function ImportPage() {
  await requireAdmin();
  return (
    <>
      <h1>Excel import</h1>
      <p className="muted">Upload the full member list. One row per member. The first row must be the column names.</p>
      <div className="box small">
        <table>
          <thead><tr><th>Column</th><th>Needed</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td>ITS</td><td>Yes</td><td>8 digit member ITS. Used to match members, so re-importing updates instead of duplicating.</td></tr>
            <tr><td>Name</td><td>Yes</td><td>Member name</td></tr>
            <tr><td>Mobile</td><td>No</td><td>Shown to the incharge</td></tr>
            <tr><td>Mohalla</td><td>Yes</td><td>New mohallas are created automatically</td></tr>
            <tr><td>Incharge ITS</td><td>No</td><td>Incharge for this member&apos;s mohalla. A login is created if it does not exist.</td></tr>
            <tr><td>Incharge Name</td><td>No</td><td>Used when creating the incharge login</td></tr>
          </tbody>
        </table>
        <p style={{ marginTop: 10 }}>
          New incharges sign in with their ITS as the password and must change it on first login.
          Existing lawazam marks are never cleared by an import.
        </p>
        <a className="btn btn-small" href="/admin/import/template">Download template</a>
      </div>
      <ImportForm />
    </>
  );
}
