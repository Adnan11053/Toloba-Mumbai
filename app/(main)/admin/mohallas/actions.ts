'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export type Result = { error?: string; ok?: string };

export async function addMohalla(_p: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const name = String(form.get('name') ?? '').trim();
  if (!name) return { error: 'Name is required.' };
  const { error } = await db().from('mohallas').insert({ name });
  if (error) return { error: error.code === '23505' ? 'This mohalla already exists.' : error.message };
  revalidatePath('/admin/mohallas');
  return { ok: `${name} added.` };
}

export async function renameMohalla(_p: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = Number(form.get('id'));
  const name = String(form.get('name') ?? '').trim();
  if (!name) return { error: 'Name is required.' };
  const { error } = await db().from('mohallas').update({ name }).eq('id', id);
  if (error) return { error: error.code === '23505' ? 'Another mohalla has this name.' : error.message };
  revalidatePath('/admin/mohallas');
  return { ok: 'Renamed.' };
}

export async function deleteMohalla(_p: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = Number(form.get('id'));
  const { count } = await db().from('members').select('id', { count: 'exact', head: true }).eq('mohalla_id', id);
  if (count) return { error: `This mohalla still has ${count} members. Move or remove them first.` };
  const { error } = await db().from('mohallas').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/admin/mohallas');
  return { ok: 'Deleted.' };
}
