'use server';

import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { SESSION_COOKIE, sessionCookieOptions, signSession } from '@/lib/session';

export type LoginState = { error?: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const its = String(form.get('its') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!/^\d{8}$/.test(its)) return { error: 'ITS must be an 8 digit number.' };
  if (!password) return { error: 'Enter your password.' };

  const { data: user } = await db()
    .from('app_users')
    .select('id, password_hash, active')
    .eq('its', its)
    .maybeSingle();

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return { error: 'ITS or password is incorrect.' };
  }
  if (!user.active) return { error: 'Your access has been disabled. Contact the admin.' };

  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(user.id), sessionCookieOptions);
  redirect('/');
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect('/login');
}
