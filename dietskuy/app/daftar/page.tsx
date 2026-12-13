import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { daftar } from "@/app/auth/actions";
import { FormAuth } from "@/components/form-auth";
import { ambilPengguna } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Daftar",
  description: "Buat akun dietskuy gratis, lalu foto isi kulkas dan dapat 3 resep lengkap.",
};

// Halaman ini cek sesi dulu (redirect kalau sudah masuk), jadi sengaja blocking.
export const instant = false;

export default async function HalamanDaftar() {
  if (await ambilPengguna()) redirect("/");

  return (
    <main id="konten" className="flex-1 px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-[26px] border-2 border-garis bg-kertas p-6 shadow-[0_3px_0_0_#e7d9c7] sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-biru">Gratis</p>
          <h1 className="mt-2 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.035em] text-biru-tua">
            Bikin akun dulu
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">
            Cuma butuh email dan password. Habis itu foto kulkas langsung bisa dipakai.
          </p>

          <FormAuth mode="daftar" aksi={daftar} />

          <p className="mt-6 text-center text-[13.5px] text-tinta/65">
            Sudah punya akun?{" "}
            <Link href="/masuk" className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2">
              Masuk
            </Link>
          </p>
        </div>

        <p className="mt-4 px-2 text-center text-[12px] leading-relaxed text-tinta/50">
          Kalau email konfirmasi diminta, cek kotak masuk (dan folder spam) sebelum masuk.
        </p>
      </div>
    </main>
  );
}
