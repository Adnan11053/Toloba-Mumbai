import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db, AppUser } from './db';
import { SESSION_COOKIE, readSession } from './session';

export const currentUser = cache(async (): Promise<AppUser | null> => {
  const store = await cookies();
  const uid = await readSession(store.get(SESSION_COOKIE)?.value);
  if (!uid) return null;
  const { data } = await db()
    .from('app_users')
    .select('id, its, name, role, active, must_change_password')
    .eq('id', uid)
    .maybeSingle();
  if (!data || !data.active) return null;
  return data as AppUser;
});

export async function requireUser(): Promise<AppUser> {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

export async function requireAdmin(): Promise<AppUser> {
  const user = await requireUser();
  if (user.role !== 'superadmin') redirect('/');
  return user;
}

/** Mohalla ids this user may work on. Superadmins may work on every mohalla. */
export async function allowedMohallaIds(user: AppUser): Promise<number[] | 'all'> {
  if (user.role === 'superadmin') return 'all';
  const { data } = await db().from('user_mohallas').select('mohalla_id').eq('user_id', user.id);
  return (data ?? []).map((r) => r.mohalla_id as number);
}

export async function canAccessMohalla(user: AppUser, mohallaId: number) {
  const ids = await allowedMohallaIds(user);
  return ids === 'all' || ids.includes(mohallaId);
}

export type MohallaRef = { id: number; name: string };

/** Mohallas the user works on, in one query. */
export async function myMohallas(user: AppUser): Promise<MohallaRef[]> {
  if (user.role === 'superadmin') {
    const { data } = await db().from('mohallas').select('id, name').order('name');
    return (data ?? []) as MohallaRef[];
  }
  const { data } = await db().from('user_mohallas').select('mohallas(id, name)').eq('user_id', user.id);
  return ((data ?? []) as unknown as { mohallas: MohallaRef | null }[])
    .map((r) => r.mohallas)
    .filter((m): m is MohallaRef => !!m)
    .sort((a, b) => a.name.localeCompare(b.name));
}
