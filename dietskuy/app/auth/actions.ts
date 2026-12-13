"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { buatKlienServer } from "@/lib/supabase/server";
import { supabaseSiap } from "@/lib/supabase/env";

export type HasilAuth = { pesan?: string };

const PESAN_UMUM = "Belum berhasil. Coba lagi sebentar ya.";

/** Ubah pesan teknis Supabase jadi kalimat yang ramah. */
function pesanRamah(pesan: string): string {
  const teks = pesan.toLowerCase();

  if (teks.includes("invalid login credentials")) return "Email atau password belum cocok.";
  if (teks.includes("email not confirmed")) return "Email belum dikonfirmasi. Cek kotak masuk ya.";
  if (teks.includes("already registered") || teks.includes("already been registered")) {
    return "Email ini sudah terdaftar. Coba masuk ya.";
  }
  if (teks.includes("password should be at least")) return "Password minimal 6 karakter.";
  if (teks.includes("unable to validate email") || teks.includes("invalid email")) {
    return "Format email belum benar.";
  }
  if (teks.includes("rate limit") || teks.includes("too many")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  if (teks.includes("signups not allowed")) return "Pendaftaran sedang ditutup.";

  return PESAN_UMUM;
}

async function alamatSitus() {
  const kepala = await headers();
  const host = kepala.get("x-forwarded-host") ?? kepala.get("host");
  const protokol = kepala.get("x-forwarded-proto") ?? "http";
  return host ? `${protokol}://${host}` : "http://localhost:3000";
}

function bacaIsian(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  return { email, password };
}

export async function masuk(_sebelumnya: HasilAuth, data: FormData): Promise<HasilAuth> {
  if (!supabaseSiap) return { pesan: "Login belum aktif di server ini." };

  const { email, password } = bacaIsian(data);
  if (!email || !password) return { pesan: "Email dan password wajib diisi." };

  try {
    const supabase = await buatKlienServer();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { pesan: pesanRamah(error.message) };
  } catch {
    return { pesan: PESAN_UMUM };
  }

  redirect("/");
}

export async function daftar(_sebelumnya: HasilAuth, data: FormData): Promise<HasilAuth> {
  if (!supabaseSiap) return { pesan: "Pendaftaran belum aktif di server ini." };

  const { email, password } = bacaIsian(data);
  if (!email || !password) return { pesan: "Email dan password wajib diisi." };
  if (password.length < 6) return { pesan: "Password minimal 6 karakter." };

  try {
    const supabase = await buatKlienServer();
    const { data: hasil, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${await alamatSitus()}/auth/konfirmasi` },
    });

    if (error) return { pesan: pesanRamah(error.message) };

    // Kalau konfirmasi email dimatikan, sesi langsung jadi.
    if (!hasil.session) {
      return {
        pesan: "Akun dibuat. Cek email kamu untuk konfirmasi, lalu masuk ya.",
      };
    }
  } catch {
    return { pesan: PESAN_UMUM };
  }

  redirect("/");
}

export async function keluar() {
  if (supabaseSiap) {
    try {
      const supabase = await buatKlienServer();
      await supabase.auth.signOut();
    } catch {
      // Kalau gagal, tetap arahkan ke beranda; cookie akan kedaluwarsa sendiri.
    }
  }

  redirect("/");
}
