/**
 * Kunci Supabase dibaca dari environment, tidak pernah ditulis di kode.
 * NEXT_PUBLIC_* memang terlihat di browser — itu wajar untuk anon key,
 * yang penting RLS di database yang menjaga datanya.
 */

export type EnvSupabase = { url: string; kunci: string };

export const supabaseSiap = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
);

export function bacaEnvSupabase(): EnvSupabase {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const kunci = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !kunci) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi");
  }

  return { url, kunci };
}
