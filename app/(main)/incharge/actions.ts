'use server';

import { revalidatePath } from 'next/cache';
import { db, PROOF_BUCKET, Status } from '@/lib/db';
import { requireUser, canAccessMohalla } from '@/lib/auth';

export type Result = { error?: string; ok?: string };

const EDITABLE: Status[] = ['open', 'draft', 'rejected'];
const MAX_BYTES = 3.5 * 1024 * 1024;

async function loadMember(id: number) {
  const { data } = await db()
    .from('members')
    .select('id, its, mohalla_id, status, proof_path')
    .eq('id', id)
    .maybeSingle();
  return data;
}

export async function markMember(form: FormData): Promise<Result> {
  const user = await requireUser();
  const id = Number(form.get('id'));
  const paid = form.get('paid') === 'yes';
  const file = form.get('proof');

  const member = await loadMember(id);
  if (!member) return { error: 'Member not found.' };
  if (!(await canAccessMohalla(user, member.mohalla_id))) return { error: 'Not allowed.' };
  if (!EDITABLE.includes(member.status)) return { error: 'This entry is already sent to admin and is locked.' };

  let proofPath: string | null = member.proof_path;

  if (paid) {
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) return { error: 'Image is too large. Please use a smaller screenshot.' };
      if (!file.type.startsWith('image/')) return { error: 'Only image files are allowed.' };
      const path = `${member.mohalla_id}/${member.its}-${Date.now()}.jpg`;
      const { error } = await db()
        .storage.from(PROOF_BUCKET)
        .upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false });
      if (error) return { error: 'Upload failed: ' + error.message };
      if (member.proof_path) await db().storage.from(PROOF_BUCKET).remove([member.proof_path]);
      proofPath = path;
    } else if (!member.proof_path || member.status === 'rejected') {
      return { error: 'Please attach the payment screenshot.' };
    }
  } else {
    if (member.proof_path) await db().storage.from(PROOF_BUCKET).remove([member.proof_path]);
    proofPath = null;
  }

  const { error } = await db()
    .from('members')
    .update({
      paid,
      proof_path: proofPath,
      status: 'draft',
      marked_by: user.id,
      marked_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/incharge');
  return { ok: 'Saved' };
}

export async function clearMark(id: number): Promise<Result> {
  const user = await requireUser();
  const member = await loadMember(id);
  if (!member) return { error: 'Member not found.' };
  if (!(await canAccessMohalla(user, member.mohalla_id))) return { error: 'Not allowed.' };
  if (member.status !== 'draft') return { error: 'Only unsent entries can be cleared.' };
  if (member.proof_path) await db().storage.from(PROOF_BUCKET).remove([member.proof_path]);
  await db()
    .from('members')
    .update({ paid: null, proof_path: null, status: 'open', marked_by: null, marked_at: null })
    .eq('id', id);
  revalidatePath('/incharge');
  return { ok: 'Cleared' };
}

export async function submitMohalla(mohallaId: number): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessMohalla(user, mohallaId))) return { error: 'Not allowed.' };
  const { data, error } = await db()
    .from('members')
    .update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('mohalla_id', mohallaId)
    .eq('status', 'draft')
    .select('id');
  if (error) return { error: error.message };
  revalidatePath('/incharge');
  revalidatePath('/admin');
  const n = data?.length ?? 0;
  return n ? { ok: `${n} entr${n === 1 ? 'y' : 'ies'} sent to admin for verification.` } : { error: 'Nothing to send.' };
}
