'use server';

import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export type PwState = { error?: string; ok?: boolean };

export async function changePassword(_prev: PwState, form: FormData): Promise<PwState> {
  const user = await requireUser();
  const current = String(form.get('current') ?? '');
  const next = String(form.get('next') ?? '');
  const confirm = String(form.get('confirm') ?? '');

  if (next.length < 6) return { error: 'New password must be at least 6 characters.' };
  if (next !== confirm) return { error: 'The two new passwords do not match.' };

  const { data } = await db().from('app_users').select('password_hash').eq('id', user.id).single();
  if (!data || !(await bcrypt.compare(current, data.password_hash))) {
    return { error: 'Current password is incorrect.' };
  }
  const hash = await bcrypt.hash(next, 10);
  const { error } = await db()
    .from('app_users')
    .update({ password_hash: hash, must_change_password: false })
    .eq('id', user.id);
  if (error) return { error: error.message };
  if (user.must_change_password) redirect('/');
  return { ok: true };
}
