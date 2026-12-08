'use client';

import { useActionState, useState } from 'react';
import { FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { runImport, ImportState } from './actions';

export default function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(runImport, {});
  const [fileName, setFileName] = useState('');
  const s = state.summary;
  return (
    <>
      <form action={action} className="card card-pad">
        {state.error && <div className="alert alert-error"><AlertCircle />{state.error}</div>}
        <label className="dropzone">
          <FileSpreadsheet />
          <b style={{ fontWeight: 600 }}>{fileName || 'Choose Excel file'}</b>
          <span className="small faint">.xlsx, .xls or .csv</span>
          <input type="file" name="file" accept=".xlsx,.xls,.csv" required onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')} />
        </label>
        <button className="btn btn-dark btn-lg btn-block" style={{ marginTop: 14 }} type="submit" disabled={pending || !fileName}>
          {pending ? 'Importing…' : 'Import'}
        </button>
      </form>

      {s && (
        <>
          <div className="section-title">Result</div>
          <div className="card card-pad">
            <div className="alert alert-ok"><CheckCircle2 />Import finished &middot; {s.rows} rows read</div>
            <table className="kv">
              <tbody>
                <tr><td>New members</td><td className="r">{s.membersAdded}</td></tr>
                <tr><td>Updated members</td><td className="r">{s.membersUpdated}</td></tr>
                <tr><td>New mohallas</td><td className="r">{s.mohallasCreated}</td></tr>
                <tr><td>New incharge logins</td><td className="r">{s.inchargesCreated}</td></tr>
                <tr><td>Incharge assignments</td><td className="r">{s.inchargeLinks}</td></tr>
              </tbody>
            </table>
            {s.errors.length > 0 && (
              <>
                <div className="section-title" style={{ color: 'var(--danger)' }}>{s.errors.length} rows skipped</div>
                <ul className="small muted" style={{ maxHeight: 240, overflowY: 'auto', paddingLeft: 18, margin: 0 }}>
                  {s.errors.map((e, i) => <li key={i} style={{ marginBottom: 4 }}>{e}</li>)}
                </ul>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
