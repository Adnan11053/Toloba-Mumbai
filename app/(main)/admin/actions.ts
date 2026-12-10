'use server';

import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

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
  return {};
}
