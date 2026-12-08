'use server';

import { revalidatePath } from 'next/cache';
import { db, Member, PROOF_BUCKET, Status } from '@/lib/db';
import { requireUser, canAccessMohalla } from '@/lib/auth';
import { MEMBER_COLS } from '@/lib/members';

export type MarkResult = { error?: string; member?: Member; url?: string | null };

const EDITABLE: Status[] = ['open', 'draft', 'rejected'];
const MAX_BYTES = 3.5 * 1024 * 1024;

async function loadMember(id: number) {
  const { data } = await db().from('members').select('id, its, mohalla_id, status, proof_path').eq('id', id).maybeSingle();
  return data;
}

async function signed(path: string | null) {
  if (!path) return null;
  const { data } = await db().storage.from(PROOF_BUCKET).createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

export async function markMember(form: FormData): Promise<MarkResult> {
  const user = await requireUser();
  const id = Number(form.get('id'));
  const paid = form.get('paid') === 'yes';
  const file = form.get('proof');

  const member = await loadMember(id);
  if (!member) return { error: 'Member not found.' };
  if (!(await canAccessMohalla(user, member.mohalla_id))) return { error: 'Not allowed.' };
  if (!EDITABLE.includes(member.status)) return { error: 'Already sent to admin. It is locked.' };

  let proofPath: string | null = member.proof_path;
  const oldPath = member.proof_path;

  if (paid) {
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) return { error: 'Image is too large. Use a smaller screenshot.' };
      if (!file.type.startsWith('image/')) return { error: 'Only images are allowed.' };
      const path = `${member.mohalla_id}/${member.its}-${Date.now()}.jpg`;
      const { error } = await db().storage.from(PROOF_BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg' });
      if (error) return { error: 'Upload failed: ' + error.message };
      proofPath = path;
    } else if (!member.proof_path || member.status === 'rejected') {
      return { error: 'Attach the payment screenshot.' };
    }
  } else {
    proofPath = null;
  }

  const { data, error } = await db()
    .from('members')
    .update({ paid, proof_path: proofPath, status: 'draft', marked_by: user.id, marked_at: new Date().toISOString() })
    .eq('id', id)
    .select(MEMBER_COLS)
    .single();
  if (error) return { error: error.message };
  if (oldPath && oldPath !== proofPath) db().storage.from(PROOF_BUCKET).remove([oldPath]).catch(() => {});
  return { member: data as Member, url: await signed(proofPath) };
}

export async function clearMark(id: number): Promise<MarkResult> {
  const user = await requireUser();
  const member = await loadMember(id);
  if (!member) return { error: 'Member not found.' };
  if (!(await canAccessMohalla(user, member.mohalla_id))) return { error: 'Not allowed.' };
  if (member.status !== 'draft') return { error: 'Only unsent entries can be cleared.' };
  const { data, error } = await db()
    .from('members')
    .update({ paid: null, proof_path: null, status: 'open', marked_by: null, marked_at: null })
    .eq('id', id)
    .select(MEMBER_COLS)
    .single();
  if (error) return { error: error.message };
  if (member.proof_path) db().storage.from(PROOF_BUCKET).remove([member.proof_path]).catch(() => {});
  return { member: data as Member, url: null };
}

export async function submitMohalla(mohallaId: number): Promise<{ error?: string; ids?: number[] }> {
  const user = await requireUser();
  if (!(await canAccessMohalla(user, mohallaId))) return { error: 'Not allowed.' };
  const { data, error } = await db()
    .from('members')
    .update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('mohalla_id', mohallaId)
    .eq('status', 'draft')
    .select('id');
  if (error) return { error: error.message };
  revalidatePath('/admin');
  return { ids: (data ?? []).map((r) => r.id as number) };
}
