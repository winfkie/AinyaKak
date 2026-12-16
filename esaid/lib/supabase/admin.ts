import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const STORE_FLAG = (process.env.ESAID_STORE || "").trim().toLowerCase();

/**
 * Adapter Supabase aktif bila URL proyek + service role key tersedia.
 * `ESAID_STORE=local` memaksa penyimpanan JSON, `ESAID_STORE=supabase`
 * memaksa Supabase (gagal keras bila key kosong).
 * Tanpa service role key, aplikasi jatuh kembali ke penyimpanan lokal
 * agar alur tamu & demo tetap berjalan.
 */
export function supabaseStoreConfigured(): boolean {
  if (STORE_FLAG === "local") return false;
  return SUPABASE_URL.length > 0 && SERVICE_KEY.length > 0;
}

/** Alasan mode penyimpanan, dipakai /api/health saat mode tidak sesuai. */
export function storeModeNote(): string | null {
  if (STORE_FLAG === "supabase" && !supabaseStoreConfigured()) {
    return "ESAID_STORE=supabase tetapi SUPABASE_SERVICE_ROLE_KEY kosong";
  }
  if (STORE_FLAG === "local" && SERVICE_KEY.length > 0) {
    return "ESAID_STORE=local memaksa penyimpanan JSON";
  }
  return null;
}

let cached: SupabaseClient | null = null;

/** Klien service-role: hanya dipakai di server (route handler / server component). */
export function adminClient(): SupabaseClient {
  if (!supabaseStoreConfigured()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local");
  }
  if (!cached) {
    cached = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
