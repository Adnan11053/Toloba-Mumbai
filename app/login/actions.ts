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

  let user: { id: number; password_hash: string; active: boolean } | null = null;
  try {
    const { data, error } = await db()
      .from('app_users')
      .select('id, password_hash, active')
      .eq('its', its)
      .maybeSingle();
    if (error) {
      console.error('Login query failed', error);
      if (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message)) {
        return { error: 'Database is not set up: run supabase/schema.sql in the Supabase SQL Editor.' };
      }
      if (/invalid api key|jwt|unauthorized/i.test(error.message)) {
        return { error: 'Server setup problem: SUPABASE_SERVICE_ROLE_KEY is wrong (use the service_role key).' };
      }
      return { error: 'Server setup problem: ' + error.message };
    }
    user = data;
  } catch (e) {
    console.error('Login failed', e);
    return { error: 'Server setup problem: ' + (e as Error).message };
  }

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return { error: 'ITS or password is incorrect.' };
  }
  if (!user.active) return { error: 'Your access has been disabled. Contact the admin.' };

  let token: string;
  try {
    token = await signSession(user.id);
  } catch (e) {
    return { error: 'Server setup problem: ' + (e as Error).message };
  }
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
  redirect('/');
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect('/login');
}
