import 'server-only';
import bcrypt from 'bcryptjs';
import * as XLSX from 'xlsx';
import { db } from './db';

export type ImportSummary = {
  rows: number;
  mohallasCreated: number;
  membersAdded: number;
  membersUpdated: number;
  inchargesCreated: number;
  inchargeLinks: number;
  errors: string[];
};

type Row = { its: string; name: string; mobile: string | null; mohalla: string; inchargeIts: string; inchargeName: string };

const HEADERS: Record<string, keyof Row> = {
  its: 'its', itsno: 'its', itsnumber: 'its', itsid: 'its', memberits: 'its',
  name: 'name', membername: 'name', fullname: 'name',
  mobile: 'mobile', mobileno: 'mobile', phone: 'mobile', contact: 'mobile', mobilenumber: 'mobile',
  mohalla: 'mohalla', mohallah: 'mohalla', mohallaname: 'mohalla',
  inchargeits: 'inchargeIts', inchargeitsno: 'inchargeIts',
  inchargename: 'inchargeName', incharge: 'inchargeName',
};

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '');
const cell = (v: unknown) => String(v ?? '').trim();
const chunk = <T,>(a: T[], n = 500) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export function parseWorkbook(buf: ArrayBuffer): { rows: Row[]; errors: string[] } {
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
  const errors: string[] = [];
  if (raw.length < 2) return { rows: [], errors: ['The sheet is empty.'] };

  const headerRow = raw[0].map(norm);
  const colOf: Partial<Record<keyof Row, number>> = {};
  headerRow.forEach((h, i) => {
    const key = HEADERS[h];
    if (key && colOf[key] === undefined) colOf[key] = i;
  });
  for (const need of ['its', 'name', 'mohalla'] as const) {
    if (colOf[need] === undefined) errors.push(`Missing column "${need === 'its' ? 'ITS' : need === 'name' ? 'Name' : 'Mohalla'}" in the first row.`);
  }
  if (errors.length) return { rows: [], errors };

  const rows: Row[] = [];
  const seen = new Set<string>();
  raw.slice(1).forEach((r, i) => {
    const line = i + 2;
    const get = (k: keyof Row) => (colOf[k] === undefined ? '' : cell(r[colOf[k]!]));
    const its = get('its').replace(/\D/g, '');
    const name = get('name');
    const mohalla = get('mohalla').replace(/\s+/g, ' ');
    if (!its && !name && !mohalla) return; // blank line
    if (!/^\d{8}$/.test(its)) return errors.push(`Row ${line}: ITS "${get('its')}" is not 8 digits - skipped.`);
    if (!name) return errors.push(`Row ${line}: name is empty - skipped.`);
    if (!mohalla) return errors.push(`Row ${line}: mohalla is empty - skipped.`);
    if (seen.has(its)) return errors.push(`Row ${line}: ITS ${its} appears twice - second one skipped.`);
    seen.add(its);
    const inchargeIts = get('inchargeIts').replace(/\D/g, '');
    if (get('inchargeIts') && !/^\d{8}$/.test(inchargeIts)) errors.push(`Row ${line}: incharge ITS "${get('inchargeIts')}" is not 8 digits - ignored.`);
    rows.push({
      its, name, mohalla,
      mobile: get('mobile') || null,
      inchargeIts: /^\d{8}$/.test(inchargeIts) ? inchargeIts : '',
      inchargeName: get('inchargeName'),
    });
  });
  return { rows, errors };
}

export async function importRows(rows: Row[], errors: string[]): Promise<ImportSummary> {
  const s: ImportSummary = { rows: rows.length, mohallasCreated: 0, membersAdded: 0, membersUpdated: 0, inchargesCreated: 0, inchargeLinks: 0, errors };
  if (!rows.length) return s;

  // 1. Mohallas (matched by name, ignoring case)
  const { data: existingM } = await db().from('mohallas').select('id, name');
  const mohallaId = new Map((existingM ?? []).map((m) => [m.name.toLowerCase(), m.id as number]));
  const newNames = [...new Map(rows.map((r) => [r.mohalla.toLowerCase(), r.mohalla])).entries()]
    .filter(([k]) => !mohallaId.has(k)).map(([, v]) => v);
  if (newNames.length) {
    const { data, error } = await db().from('mohallas').insert(newNames.map((name) => ({ name }))).select('id, name');
    if (error) throw new Error('Could not create mohallas: ' + error.message);
    for (const m of data ?? []) mohallaId.set(m.name.toLowerCase(), m.id);
    s.mohallasCreated = data?.length ?? 0;
  }

  // 2. Members (matched by ITS; existing status/proof is kept)
  const allIts = rows.map((r) => r.its);
  const existingIts = new Set<string>();
  for (const part of chunk(allIts)) {
    const { data } = await db().from('members').select('its').in('its', part);
    for (const m of data ?? []) existingIts.add(m.its);
  }
  const payload = rows.map((r) => ({ its: r.its, name: r.name, mobile: r.mobile, mohalla_id: mohallaId.get(r.mohalla.toLowerCase())! }));
  for (const part of chunk(payload)) {
    const { error } = await db().from('members').upsert(part, { onConflict: 'its' });
    if (error) throw new Error('Could not save members: ' + error.message);
  }
  s.membersUpdated = allIts.filter((i) => existingIts.has(i)).length;
  s.membersAdded = allIts.length - s.membersUpdated;

  // 3. Incharges
  const incharges = new Map<string, { name: string; mohallas: Set<number> }>();
  for (const r of rows) {
    if (!r.inchargeIts) continue;
    const e = incharges.get(r.inchargeIts) ?? { name: r.inchargeName, mohallas: new Set<number>() };
    if (!e.name && r.inchargeName) e.name = r.inchargeName;
    e.mohallas.add(mohallaId.get(r.mohalla.toLowerCase())!);
    incharges.set(r.inchargeIts, e);
  }
  if (incharges.size) {
    const itsList = [...incharges.keys()];
    const { data: existingU } = await db().from('app_users').select('id, its').in('its', itsList);
    const userId = new Map((existingU ?? []).map((u) => [u.its, u.id as number]));
    const toCreate = [];
    for (const its of itsList.filter((i) => !userId.has(i))) {
      const e = incharges.get(its)!;
      const name = e.name || rows.find((r) => r.its === its)?.name || `Incharge ${its}`;
      toCreate.push({ its, name, role: 'incharge', must_change_password: true, password_hash: await bcrypt.hash(its, 8) });
    }
    if (toCreate.length) {
      const { data, error } = await db().from('app_users').insert(toCreate).select('id, its');
      if (error) throw new Error('Could not create incharges: ' + error.message);
      for (const u of data ?? []) userId.set(u.its, u.id);
      s.inchargesCreated = data?.length ?? 0;
    }
    const links = [];
    for (const [its, e] of incharges) for (const m of e.mohallas) links.push({ user_id: userId.get(its)!, mohalla_id: m });
    const { error } = await db().from('user_mohallas').upsert(links, { onConflict: 'user_id,mohalla_id', ignoreDuplicates: true });
    if (error) throw new Error('Could not link incharges: ' + error.message);
    s.inchargeLinks = links.length;
  }
  return s;
}

export function templateWorkbook(): Buffer {
  const ws = XLSX.utils.aoa_to_sheet([
    ['ITS', 'Name', 'Mobile', 'Mohalla', 'Incharge ITS', 'Incharge Name'],
    ['20000001', 'Example Member One', '9800000001', 'Example Mohalla', '20000100', 'Example Incharge'],
    ['20000002', 'Example Member Two', '', 'Example Mohalla', '20000100', 'Example Incharge'],
  ]);
  ws['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 14 }, { wch: 22 }, { wch: 14 }, { wch: 24 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Members');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
