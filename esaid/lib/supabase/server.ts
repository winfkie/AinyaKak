import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "./config";
import { isSessionDeletion } from "./cookie-guard";

/** Klien Supabase berbasis cookie untuk Server Component & Route Handler. */
export async function supabaseServer(): Promise<SupabaseClient | null> {
  if (!supabaseConfigured()) return null;

  const store = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet
            .filter(({ value, options }) => !isSessionDeletion(value, options))
            .forEach(({ name, value, options }) => {
              store.set(name, value, options);
            });
        } catch {
          /* dipanggil dari Server Component: aman diabaikan, middleware yang menyegarkan sesi */
        }
      },
    },
  });
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

function displayName(metadata: Record<string, unknown> | undefined, email: string): string {
  const candidates = ["full_name", "name", "display_name", "user_name"];
  for (const key of candidates) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return email.split("@")[0] ?? email;
}

/** User yang sedang login, atau null untuk tamu / saat Supabase belum dikonfigurasi. */
export async function getAuthUser(): Promise<AuthUser | null> {
  const supabase = await supabaseServer();
  if (!supabase) return null;

  // Permintaan paralel bisa berlomba menyegarkan token (rotasi refresh token):
  // percobaan kedua membaca cookie yang sudah diperbarui.
  let result = await supabase.auth.getUser();
  if (result.error || !result.data?.user?.email) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    result = await supabase.auth.getUser();
  }
  const { data, error } = result;
  if (error || !data?.user?.email) return null;

  const email = data.user.email;
  return {
    id: data.user.id,
    email,
    name: displayName(data.user.user_metadata as Record<string, unknown> | undefined, email),
  };
}
