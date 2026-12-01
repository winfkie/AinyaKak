import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { masuk } from "@/app/auth/actions";
import { FormAuth } from "@/components/form-auth";
import { ambilPengguna } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke dietskuy supaya bisa foto isi kulkas dan dapat resep dari bahan yang terlihat.",
};

// Halaman ini cek sesi dulu (redirect kalau sudah masuk), jadi sengaja blocking.
export const instant = false;

export default async function HalamanMasuk() {
  if (await ambilPengguna()) redirect("/");

  return (
    <main id="konten" className="flex-1 px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-[26px] border-2 border-garis bg-kertas p-6 shadow-[0_3px_0_0_#e7d9c7] sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-biru">Akun</p>
          <h1 className="mt-2 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.035em] text-biru-tua">
            Masuk dulu ya
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">
            Biar bisa foto isi kulkas. Ngetik bahan tetap bisa tanpa login.
          </p>

          <FormAuth mode="masuk" aksi={masuk} />

          <p className="mt-6 text-center text-[13.5px] text-tinta/65">
            Belum punya akun?{" "}
            <Link href="/daftar" className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2">
              Daftar gratis
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
