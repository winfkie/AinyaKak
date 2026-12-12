import "server-only";

import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Pembayaran Premium lewat SumoPod Managed Payment.
 *
 * Semua variabel di bawah hanya dibaca di server lewat process.env.
 * Nilainya tidak pernah ditulis di kode dan tidak pernah dikirim ke browser.
 * SUPABASE_SERVICE_ROLE_KEY hanya dipakai di sini (checkout + webhook).
 */

export const HARGA_PREMIUM = 29_000;
export const DURASI_PREMIUM_HARI = 60;

export type EnvPembayaran = {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
  siteUrl: string;
  serviceKey: string;
};

const ambil = (nama: string) => (process.env[nama] ?? "").trim();

/** Base URL API: `/api/v1` hanya ditambahkan kalau belum ada di akhir URL. */
export function urlApiPembayaran(base: string): string {
  const bersih = base.trim().replace(/\/+$/, "");
  return /\/api\/v1$/i.test(bersih) ? bersih : `${bersih}/api/v1`;
}

/**
 * null kalau konfigurasi belum lengkap — pemanggil membalas pesan ramah,
 * bukan error teknis.
 */
export function bacaEnvPembayaran(): EnvPembayaran | null {
  const baseUrl = ambil("SUMOPOD_PAY_BASE_URL");
  const apiKey = ambil("SUMOPOD_PAY_API_KEY");
  const webhookSecret = ambil("SUMOPOD_PAY_WEBHOOK_SECRET");
  const serviceKey = ambil("SUPABASE_SERVICE_ROLE_KEY");
  const siteUrl = ambil("NEXT_PUBLIC_SITE_URL").replace(/\/+$/, "");

  if (!baseUrl || !apiKey || !serviceKey) return null;

  return { baseUrl, apiKey, webhookSecret, siteUrl, serviceKey };
}

/** Klien Supabase dengan service role key. Hanya untuk server. */
export function buatKlienAdmin(): SupabaseClient | null {
  const url = ambil("NEXT_PUBLIC_SUPABASE_URL");
  const kunci = ambil("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !kunci) return null;

  return createClient(url, kunci, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** order_id dibuat server, tidak pernah dari browser. */
export function buatOrderId(): string {
  const acak = randomUUID().replace(/-/g, "").slice(0, 12);
  return `dsk-${Date.now().toString(36)}-${acak}`;
}

/**
 * Alamat situs untuk success/cancel URL. Pakai NEXT_PUBLIC_SITE_URL kalau ada,
 * kalau tidak pakai origin permintaan (berguna saat uji di localhost).
 */
export function alamatSitus(env: EnvPembayaran, permintaan: Request): string {
  if (env.siteUrl) return env.siteUrl;
  try {
    return new URL(permintaan.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

/** Ambil string pertama yang tidak kosong dari beberapa kandidat. */
export function teksPertama(...nilai: unknown[]): string | null {
  for (const item of nilai) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (typeof item === "number" && Number.isFinite(item)) return String(item);
  }
  return null;
}

/** Angka bulat dari string/angka, atau null. */
export function angkaPertama(...nilai: unknown[]): number | null {
  for (const item of nilai) {
    if (typeof item === "number" && Number.isFinite(item)) return Math.round(item);
    if (typeof item === "string" && item.trim() && !Number.isNaN(Number(item))) {
      return Math.round(Number(item));
    }
  }
  return null;
}

/** Nama field saja — untuk log saat payload tidak dikenali (tanpa nilai). */
export function namaField(isi: Record<string, unknown>): string {
  return Object.keys(isi).sort().join(", ") || "(kosong)";
}

/** Link bayar bisa ada di level atas atau di dalam `data`. */
function cariLinkBayar(isi: Record<string, unknown>): string | null {
  const dalam = (isi.data ?? {}) as Record<string, unknown>;
  return teksPertama(
    isi.payment_link_url,
    isi.payment_link,
    isi.payment_url,
    isi.checkout_url,
    isi.url,
    dalam.payment_link_url,
    dalam.payment_link,
    dalam.payment_url,
    dalam.checkout_url,
    dalam.url,
  );
}

function cariPaymentId(isi: Record<string, unknown>): string | null {
  const dalam = (isi.data ?? {}) as Record<string, unknown>;
  return teksPertama(isi.payment_id, isi.id, dalam.payment_id, dalam.id);
}

export type HasilLinkBayar =
  | { ok: true; link: string; paymentId: string | null }
  | { ok: false; sebab: "koneksi" | "ditolak" | "tanpa-link"; status?: number; field?: string };

/**
 * Minta link pembayaran ke SumoPod. Nominal dan order_id selalu dari server.
 * Tidak pernah melempar error: pemanggil membalas pesan ramah.
 */
export async function mintaLinkBayar(
  env: EnvPembayaran,
  { orderId, situs }: { orderId: string; situs: string },
): Promise<HasilLinkBayar> {
  let respons: Response;

  try {
    respons = await fetch(`${urlApiPembayaran(env.baseUrl)}/payments`, {
      method: "POST",
      headers: {
        "X-Api-Key": env.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        order_id: orderId,
        amount: HARGA_PREMIUM,
        currency: "IDR",
        expires_in_hours: 24,
        success_return_url: `${situs}/premium/sukses`,
        cancel_return_url: `${situs}/premium`,
        payment_method_type_code: "QRIS",
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (galat) {
    console.warn(
      "[pembayaran] provider tidak bisa dihubungi:",
      galat instanceof Error ? galat.message : "tak dikenal",
    );
    return { ok: false, sebab: "koneksi" };
  }

  const teks = await respons.text();
  let isi: Record<string, unknown> = {};
  try {
    const terurai: unknown = JSON.parse(teks);
    if (terurai && typeof terurai === "object") isi = terurai as Record<string, unknown>;
  } catch {
    // Bukan JSON — diperlakukan sebagai gagal.
  }

  if (!respons.ok) {
    return { ok: false, sebab: "ditolak", status: respons.status, field: namaField(isi) };
  }

  const link = cariLinkBayar(isi);
  if (!link) {
    return { ok: false, sebab: "tanpa-link", status: respons.status, field: namaField(isi) };
  }

  return { ok: true, link, paymentId: cariPaymentId(isi) };
}
