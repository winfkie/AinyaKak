import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";

import { bacaEnvSupabase, supabaseSiap } from "@/lib/supabase/env";

/**
 * Klien Supabase untuk Server Component, Server Action, dan Route Handler.
 * Sesi disimpan di cookie httpOnly yang dikelola @supabase/ssr.
 */
export async function buatKlienServer() {
  const { url, kunci } = bacaEnvSupabase();
  const toples = await cookies();

  return createServerClient(url, kunci, {
    cookies: {
      getAll: () => toples.getAll(),
      setAll: (daftar) => {
        try {
          for (const { name, value, options } of daftar) {
            toples.set(name, value, options);
          }
        } catch {
          // Server Component tidak boleh menulis cookie.
          // Penyegaran sesi ditangani proxy.ts.
        }
      },
    },
  });
}

/** Pengguna yang sedang login, atau null. Tidak pernah melempar error. */
export async function ambilPengguna(): Promise<User | null> {
  if (!supabaseSiap) return null;

  try {
    const supabase = await buatKlienServer();
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    return null;
  }
}
