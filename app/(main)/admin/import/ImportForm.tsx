'use client';

import { useActionState } from 'react';
import { runImport, ImportState } from './actions';

export default function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(runImport, {});
  const s = state.summary;
  return (
    <>
      <form action={action} className="box">
        {state.error && <div className="msg msg-error">{state.error}</div>}
        <div className="row">
          <div className="field"><label>Excel file (.xlsx, .xls or .csv)</label><input type="file" name="file" accept=".xlsx,.xls,.csv" required /></div>
          <div className="field shrink"><button className="btn-primary" type="submit" disabled={pending}>{pending ? 'Importing...' : 'Import'}</button></div>
        </div>
      </form>
      {s && (
        <div className="box">
          <div className="msg msg-ok">Import finished. {s.rows} rows read.</div>
          <table>
            <tbody>
              <tr><td>New members added</td><td className="num">{s.membersAdded}</td></tr>
              <tr><td>Existing members updated</td><td className="num">{s.membersUpdated}</td></tr>
              <tr><td>New mohallas created</td><td className="num">{s.mohallasCreated}</td></tr>
              <tr><td>New incharge logins created</td><td className="num">{s.inchargesCreated}</td></tr>
              <tr><td>Incharge-mohalla assignments</td><td className="num">{s.inchargeLinks}</td></tr>
            </tbody>
          </table>
          {s.errors.length > 0 && (
            <>
              <h2>Rows with problems ({s.errors.length})</h2>
              <ul className="small" style={{ maxHeight: 260, overflowY: 'auto' }}>
                {s.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}
