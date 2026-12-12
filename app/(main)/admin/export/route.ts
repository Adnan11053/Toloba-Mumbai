import * as XLSX from 'xlsx';
import { db, Member, PROOF_BUCKET } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { MEMBER_COLS } from '@/lib/members';
import { lawazamLabel, approvalLabel, tagCounts } from '@/lib/tags';

export const maxDuration = 60;

const LINK_DAYS = 7;

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '';

async function allMembers(mohallaId?: number): Promise<Member[]> {
  const out: Member[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from('members').select(MEMBER_COLS).order('mohalla_id').order('name').range(from, from + 999);
    if (mohallaId) q = q.eq('mohalla_id', mohallaId);
    const { data } = await q;
    out.push(...((data ?? []) as Member[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function links(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 500) {
    const { data } = await db().storage.from(PROOF_BUCKET).createSignedUrls(paths.slice(i, i + 500), LINK_DAYS * 86400);
    for (const r of data ?? []) if (r.path && r.signedUrl) out.set(r.path, r.signedUrl);
  }
  return out;
}

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== 'superadmin') return new Response('Not allowed', { status: 403 });

  const url = new URL(req.url);
  const mohallaId = url.searchParams.get('m') ? Number(url.searchParams.get('m')) : undefined;

  const [{ data: mohallas }, members] = await Promise.all([
    db().from('mohallas').select('id, name').order('name'),
    allMembers(mohallaId),
  ]);
  const mName = new Map((mohallas ?? []).map((m) => [m.id, m.name as string]));
  if (mohallaId && !mName.has(mohallaId)) return new Response('Mohalla not found', { status: 404 });

  const proof = await links(members.map((m) => m.proof_path).filter((p): p is string => !!p));

  const header = ['ITS', 'Name', 'Mobile', 'Mohalla', 'Lawazam', 'Approval', 'Admin remark', 'Entered on', 'Approved / reviewed on', `Screenshot link (valid ${LINK_DAYS} days)`];
  const rows = members.map((m) => [
    m.its, m.name, m.mobile ?? '', mName.get(m.mohalla_id) ?? '', lawazamLabel(m), approvalLabel(m),
    m.remark ?? '', fmt(m.marked_at), fmt(m.reviewed_at), m.proof_path ? proof.get(m.proof_path) ?? '' : '',
  ]);
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  sheet['!cols'] = [{ wch: 11 }, { wch: 28 }, { wch: 13 }, { wch: 20 }, { wch: 10 }, { wch: 17 }, { wch: 24 }, { wch: 19 }, { wch: 22 }, { wch: 40 }];
  sheet['!autofilter'] = { ref: `A1:J${rows.length + 1}` };
  rows.forEach((r, i) => {
    const link = r[9];
    if (link) sheet[`J${i + 2}`] = { t: 's', v: 'Open screenshot', l: { Target: link } };
  });

  // Summary per mohalla
  const byMohalla = new Map<number, Member[]>();
  for (const m of members) byMohalla.set(m.mohalla_id, [...(byMohalla.get(m.mohalla_id) ?? []), m]);
  const sumHeader = ['Mohalla', 'Members', 'Paid', 'Paid other way', 'Not paid', 'No entry', 'Pending approval', 'Approved', 'Sent back', 'Status'];
  const sumRows = [...byMohalla.entries()]
    .sort((a, b) => (mName.get(a[0]) ?? '').localeCompare(mName.get(b[0]) ?? ''))
    .map(([id, list]) => {
      const c = tagCounts(list);
      return [mName.get(id) ?? '', c.all, c.paid, c.other, c.unpaid, c.noentry, c.pending, c.approved, c.rejected, c.approved === c.all ? 'Fully approved' : 'In progress'];
    });
  if (!mohallaId && sumRows.length > 1) {
    const t = tagCounts(members);
    sumRows.push(['TOTAL', t.all, t.paid, t.other, t.unpaid, t.noentry, t.pending, t.approved, t.rejected, '']);
  }
  const summary = XLSX.utils.aoa_to_sheet([sumHeader, ...sumRows]);
  summary['!cols'] = [{ wch: 24 }, ...Array(8).fill({ wch: 11 }), { wch: 15 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, summary, 'Summary');
  XLSX.utils.book_append_sheet(wb, sheet, 'Members');
  const buf: Buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const date = new Date().toISOString().slice(0, 10);
  const base = mohallaId ? (mName.get(mohallaId) ?? 'mohalla').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') : 'All-mohallas';
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Lawazam-${base}-${date}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
