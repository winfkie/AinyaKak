const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const rawKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

export const SUPABASE_URL = rawUrl.replace(/\/+$/, "");
export const SUPABASE_ANON_KEY = rawKey;

/**
 * Login hanya aktif bila kedua variabel Supabase terisi.
 * Tanpa kredensial, aplikasi tetap berjalan penuh dalam mode tamu.
 */
export function supabaseConfigured(): boolean {
  return SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}
