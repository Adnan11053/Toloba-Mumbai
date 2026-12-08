'use server';

import { revalidatePath } from 'next/cache';
import { db, Member, proofLinks, ProofLinks } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { listMembers } from '@/lib/members';

export async function approve(ids: number[]): Promise<{ error?: string; ids?: number[] }> {
  const admin = await requireAdmin();
  if (!ids.length) return { error: 'Nothing selected.' };
  const { data, error } = await db()
    .from('members')
    .update({ status: 'approved', remark: null, reviewed_by: admin.id, reviewed_at: new Date().toISOString() })
    .in('id', ids)
    .in('status', ['submitted', 'draft'])
    .select('id');
  if (error) return { error: error.message };
  revalidatePath('/admin');
  return { ids: (data ?? []).map((r) => r.id as number) };
}

export async function sendBack(id: number, remark: string): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  remark = remark.trim();
  if (!remark) return { error: 'Write what is wrong so the incharge can fix it.' };
  const { error } = await db()
    .from('members')
    .update({ status: 'rejected', remark, reviewed_by: admin.id, reviewed_at: new Date().toISOString() })
    .eq('id', id)
    .in('status', ['submitted', 'draft', 'approved']);
  if (error) return { error: error.message };
  revalidatePath('/admin');
  return {};
}

/** Latest member list of a mohalla, plus signed links for screenshots the browser does not have yet. */
export async function fetchMohalla(mohallaId: number, knownPaths: string[]): Promise<{ members: Member[]; links: ProofLinks }> {
  await requireAdmin();
  const members = await listMembers(mohallaId);
  const known = new Set(knownPaths);
  const links = await proofLinks(members.map((m) => m.proof_path).filter((p) => p && !known.has(p)));
  return { members, links };
}
