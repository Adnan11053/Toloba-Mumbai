'use server';

import { db, Member, PROOF_BUCKET, Status, thumbPath, proofLinks } from '@/lib/db';
import { requireUser, allowedMohallaIds } from '@/lib/auth';
import { MEMBER_COLS } from '@/lib/members';

export type MarkResult = { error?: string; member?: Member; url?: string | null; thumb?: string | null };

// Entries go to admin as soon as they are marked. They can be changed until admin approves.
const EDITABLE: Status[] = ['open', 'draft', 'submitted', 'rejected'];
const MAX_BYTES = 3.5 * 1024 * 1024;

async function loadAllowed(userP: ReturnType<typeof requireUser>, id: number) {
  const user = await userP;
  const [member, allowed] = await Promise.all([loadMember(id), allowedMohallaIds(user)]);
  const ok = !!member && (allowed === 'all' || allowed.includes(member.mohalla_id));
  return { user, member, ok };
}

async function loadMember(id: number) {
  const { data } = await db().from('members').select('id, its, mohalla_id, status, proof_path').eq('id', id).maybeSingle();
  return data;
}


export async function markMember(form: FormData): Promise<MarkResult> {
  const id = Number(form.get('id'));
  const other = form.get('other') === 'yes';
  const paid = form.get('paid') === 'yes' || other;
  const file = form.get('proof');
  const thumb = form.get('thumb');

  const { user, member, ok } = await loadAllowed(requireUser(), id);
  if (!member) return { error: 'Member not found.' };
  if (!ok) return { error: 'Not allowed.' };
  if (!EDITABLE.includes(member.status)) return { error: 'Already approved by admin. It is locked.' };

  let proofPath: string | null = member.proof_path;
  const oldPath = member.proof_path;

  if (other) {
    proofPath = null; // paid another way: no screenshot, admin will call to confirm
  } else if (paid) {
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) return { error: 'Image is too large. Use a smaller screenshot.' };
      if (!file.type.startsWith('image/')) return { error: 'Only images are allowed.' };
      const path = `${member.mohalla_id}/${member.its}-${Date.now()}.jpg`;
      const bucket = db().storage.from(PROOF_BUCKET);
      const [{ error }] = await Promise.all([
        bucket.upload(path, file, { contentType: file.type || 'image/jpeg' }),
        thumb instanceof File && thumb.size > 0 && thumb.size < 300_000
          ? bucket.upload(thumbPath(path), thumb, { contentType: 'image/jpeg' })
          : Promise.resolve(null),
      ]);
      if (error) return { error: 'Upload failed: ' + error.message };
      proofPath = path;
    } else if (!member.proof_path || member.status === 'rejected') {
      return { error: 'Attach the payment screenshot.' };
    }
  } else {
    proofPath = null;
  }

  const now = new Date().toISOString();
  const { data, error } = await db()
    .from('members')
    .update({ paid, paid_other: other, proof_path: proofPath, status: 'submitted', marked_by: user.id, marked_at: now, submitted_at: now })
    .eq('id', id)
    .select(MEMBER_COLS)
    .single();
  if (error) return { error: error.message };
  if (oldPath && oldPath !== proofPath) db().storage.from(PROOF_BUCKET).remove([oldPath, thumbPath(oldPath)]).catch(() => {});
  const links = await proofLinks([proofPath]);
  return { member: data as Member, url: proofPath ? links.full[proofPath] ?? null : null, thumb: proofPath ? links.thumb[proofPath] ?? null : null };
}

export async function clearMark(id: number): Promise<MarkResult> {
  const { member, ok } = await loadAllowed(requireUser(), id);
  if (!member) return { error: 'Member not found.' };
  if (!ok) return { error: 'Not allowed.' };
  if (member.status !== 'submitted' && member.status !== 'draft') return { error: 'This entry cannot be cleared now.' };
  const { data, error } = await db()
    .from('members')
    .update({ paid: null, paid_other: false, proof_path: null, status: 'open', marked_by: null, marked_at: null, submitted_at: null })
    .eq('id', id)
    .select(MEMBER_COLS)
    .single();
  if (error) return { error: error.message };
  if (member.proof_path) db().storage.from(PROOF_BUCKET).remove([member.proof_path, thumbPath(member.proof_path)]).catch(() => {});
  return { member: data as Member, url: null };
}
