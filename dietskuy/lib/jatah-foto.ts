import "server-only";

import { supabaseSiap } from "@/lib/supabase/env";
import { buatKlienServer } from "@/lib/supabase/server";
import type { Jatah } from "@/lib/jatah-tipe";

export type { Jatah };

export type HasilPakaiJatah = Jatah & { diizinkan: boolean };

export const BATAS_GRATIS = 2;
export const BATAS_PREMIUM = 30;

export const PESAN_JATAH_HABIS = "Jatah foto hari ini habis, reset pukul 00.00 WIB.";
export const PESAN_BELUM_SIAP = "Fitur foto lagi disiapkan. Coba lagi nanti ya.";

function keAngka(nilai: unknown, cadangan: number): number {
  return typeof nilai === "number" && Number.isFinite(nilai) ? nilai : cadangan;
}

/** Rapikan satu baris hasil RPC jadi Jatah. Null kalau bentuknya tidak dikenal. */
function rapikan(baris: unknown): Jatah | null {
  if (!baris || typeof baris !== "object") return null;

  const isi = baris as Record<string, unknown>;
  const premium = isi.premium === true;
  const batas = keAngka(isi.batas, premium ? BATAS_PREMIUM : BATAS_GRATIS);
  const terpakai = Math.max(keAngka(isi.terpakai, 0), 0);
  const sisa = Math.max(keAngka(isi.sisa, batas - terpakai), 0);

  return { terpakai, batas, sisa, premium };
}

function barisPertama(data: unknown): unknown {
  return Array.isArray(data) ? data[0] : data;
}

function catatGalat(aksi: string, galat: unknown) {
  console.warn(
    `[jatah-foto] ${aksi}:`,
    galat instanceof Error ? galat.message : typeof galat === "string" ? galat : "tak dikenal",
  );
}

/**
 * Baca sisa jatah tanpa memakainya (untuk ditampilkan di halaman).
 * Null kalau belum login, env kosong, atau SQL batas-foto.sql belum dijalankan.
 */
export async function lihatJatah(): Promise<Jatah | null> {
  if (!supabaseSiap) return null;

  try {
    const supabase = await buatKlienServer();
    const { data, error } = await supabase.rpc("lihat_jatah_foto");

    if (error) {
      catatGalat("gagal baca jatah", error.message);
      return null;
    }

    return rapikan(barisPertama(data));
  } catch (galat) {
    catatGalat("gagal baca jatah", galat);
    return null;
  }
}

/**
 * Pakai satu jatah. Pengecekan batas terjadi atomik di database
 * (pakai_jatah_foto), jadi dua permintaan bersamaan tidak bisa melewati batas.
 * Null = jatah tidak bisa dipastikan (SQL belum dijalankan / database galat).
 */
export async function pakaiJatah(): Promise<HasilPakaiJatah | null> {
  if (!supabaseSiap) return null;

  try {
    const supabase = await buatKlienServer();
    const { data, error } = await supabase.rpc("pakai_jatah_foto");

    if (error) {
      catatGalat("gagal pakai jatah", error.message);
      return null;
    }

    const baris = barisPertama(data);
    const jatah = rapikan(baris);

    if (!jatah) {
      catatGalat("gagal pakai jatah", "bentuk hasil RPC tidak dikenal");
      return null;
    }

    const diizinkan = (baris as { diizinkan?: unknown } | null)?.diizinkan === true;

    return { ...jatah, diizinkan };
  } catch (galat) {
    catatGalat("gagal pakai jatah", galat);
    return null;
  }
}

/**
 * Catatan: tidak ada pengembalian jatah. Satu permintaan foto dari pengguna
 * memotong tepat satu jatah, termasuk kalau AI gagal atau perlu coba ulang.
 * Fungsi pengembalian jatah di database sudah tidak dipakai dan izinnya dicabut.
 */
