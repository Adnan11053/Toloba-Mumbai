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
  paid_other: boolean;
  proof_path: string | null;
  status: Status;
  remark: string | null;
  marked_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  marker_name?: string | null;
  marker_its?: string | null;
};

export const thumbPath = (p: string) => p.replace(/.jpg$/i, '') + '.t.jpg';

async function sign(list: string[], seconds: number): Promise<Record<string, string>> {
  if (!list.length) return {};
  const { data, error } = await db().storage.from(PROOF_BUCKET).createSignedUrls(list, seconds);
  const out: Record<string, string> = {};
  if (error) return out;
  for (const row of data ?? []) if (row.path && row.signedUrl && !row.error) out[row.path] = row.signedUrl;
  return out;
}

export async function signedUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  return sign(paths.filter((p): p is string => !!p), 60 * 60);
}

export type ProofLinks = { full: Record<string, string>; thumb: Record<string, string> };

/** Signed links for full screenshots and their small thumbnails (keyed by the full proof path). */
export async function proofLinks(paths: (string | null)[], withFull = true): Promise<ProofLinks> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const [full, t] = await Promise.all([withFull ? sign(list, 60 * 60) : Promise.resolve({} as Record<string, string>), sign(list.map(thumbPath), 60 * 60)]);
  const thumb: Record<string, string> = {};
  for (const p of list) {
    const u = t[thumbPath(p)] ?? full[p];
    if (u) thumb[p] = u;
  }
  return { full, thumb };
}

/** Signed links for the full screenshots only (used when the admin opens one). */
export async function fullLinks(paths: string[]): Promise<Record<string, string>> {
  return sign([...new Set(paths)], 60 * 60);
}
