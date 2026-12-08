'use server';

import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { db, PERMANENT_ADMIN_ITS } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export type Result = { error?: string; ok?: string };

export async function createUser(_prev: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const its = String(form.get('its') ?? '').trim();
  const name = String(form.get('name') ?? '').trim();
  const role = form.get('role') === 'superadmin' ? 'superadmin' : 'incharge';
  const password = String(form.get('password') ?? '').trim() || its;
  const mohallaIds = form.getAll('mohallas').map(Number).filter(Boolean);

  if (!/^\d{8}$/.test(its)) return { error: 'ITS must be 8 digits.' };
  if (!name) return { error: 'Name is required.' };
  if (role === 'incharge' && !mohallaIds.length) return { error: 'Tick at least one mohalla for this incharge.' };

  const { data: existing } = await db().from('app_users').select('id').eq('its', its).maybeSingle();
  if (existing) return { error: 'A user with this ITS already exists. Edit them from the list instead.' };

  const { data: user, error } = await db()
    .from('app_users')
    .insert({ its, name, role, password_hash: await bcrypt.hash(password, 10), must_change_password: true })
    .select('id')
    .single();
  if (error) return { error: error.message };

  if (mohallaIds.length) {
    await db().from('user_mohallas').insert(mohallaIds.map((m) => ({ user_id: user.id, mohalla_id: m })));
  }
  revalidatePath('/admin/users');
  return { ok: `${name} added. First password: ${password === its ? 'their ITS number' : 'as entered'}.` };
}

export async function updateUser(_prev: Result, form: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(form.get('id'));
  const name = String(form.get('name') ?? '').trim();
  const role = form.get('role') === 'superadmin' ? 'superadmin' : 'incharge';
  const active = form.get('active') === 'on';
  const mohallaIds = form.getAll('mohallas').map(Number).filter(Boolean);

  const { data: target } = await db().from('app_users').select('id, its').eq('id', id).maybeSingle();
  if (!target) return { error: 'User not found.' };
  if (!name) return { error: 'Name is required.' };
  if (role === 'incharge' && !mohallaIds.length) return { error: 'Tick at least one mohalla for this incharge.' };

  const permanent = target.its === PERMANENT_ADMIN_ITS;
  if (permanent && (role !== 'superadmin' || !active)) {
    return { error: 'The permanent superadmin cannot be demoted or disabled.' };
  }
  if (target.id === admin.id && (role !== 'superadmin' || !active)) {
    return { error: 'You cannot remove your own admin access.' };
  }

  const { error } = await db().from('app_users').update({ name, role, active }).eq('id', id);
  if (error) return { error: error.message };

  await db().from('user_mohallas').delete().eq('user_id', id);
  if (mohallaIds.length) {
    await db().from('user_mohallas').insert(mohallaIds.map((m) => ({ user_id: id, mohalla_id: m })));
  }
  revalidatePath('/admin/users');
  return { ok: 'Saved.' };
}

export async function resetPassword(_prev: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = Number(form.get('id'));
  const { data: target } = await db().from('app_users').select('id, its').eq('id', id).maybeSingle();
  if (!target) return { error: 'User not found.' };
  const password = String(form.get('password') ?? '').trim() || target.its;
  if (password.length < 6) return { error: 'Password must be at least 6 characters.' };
  const { error } = await db()
    .from('app_users')
    .update({ password_hash: await bcrypt.hash(password, 10), must_change_password: true })
    .eq('id', id);
  if (error) return { error: error.message };
  return { ok: `Password reset to ${password === target.its ? 'their ITS number' : 'the one you entered'}. They will be asked to change it on next login.` };
}

export async function deleteUser(_prev: Result, form: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(form.get('id'));
  const { data: target } = await db().from('app_users').select('id, its').eq('id', id).maybeSingle();
  if (!target) return { error: 'User not found.' };
  if (target.its === PERMANENT_ADMIN_ITS) return { error: 'The permanent superadmin cannot be deleted.' };
  if (target.id === admin.id) return { error: 'You cannot delete yourself.' };
  const { error } = await db().from('app_users').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/admin/users');
  return { ok: 'deleted' };
}
