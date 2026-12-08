import 'server-only';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

export const PROOF_BUCKET = 'proofs';
export const PERMANENT_ADMIN_ITS = '30330034';

export type Role = 'superadmin' | 'incharge';
export type Status = 'open' | 'draft' | 'submitted' | 'approved' | 'rejected';

export type AppUser = {
  id: number;
  its: string;
  name: string;
  role: Role;
  active: boolean;
  must_change_password: boolean;
};

export type Member = {
  id: number;
  its: string;
  name: string;
  mobile: string | null;
  mohalla_id: number;
  paid: boolean | null;
  proof_path: string | null;
  status: Status;
  remark: string | null;
  marked_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
};

export async function signedUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const list = paths.filter((p): p is string => !!p);
  if (list.length === 0) return {};
  const { data } = await db().storage.from(PROOF_BUCKET).createSignedUrls(list, 60 * 60);
  const out: Record<string, string> = {};
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}
