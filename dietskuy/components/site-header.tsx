import Link from "next/link";
import type { User } from "@supabase/supabase-js";

import { keluar } from "@/app/auth/actions";
import { IkonKulkas, IkonPanah } from "@/components/icons";

/**
 * Tampilan header. Murni presentasional supaya bisa dipakai sebagai
 * fallback statis di dalam <Suspense> (lihat app/layout.tsx).
 */
export function SiteHeader({ pengguna }: { pengguna: User | null }) {
  return (
    <header className="sticky top-0 z-50 border-b border-garis/70 bg-kulkas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="dietskuy, ke beranda">
          <span className="grid h-9 w-9 -rotate-3 place-items-center rounded-[12px] border-2 border-tinta bg-kuning text-tinta shadow-[2px_2px_0_0_#232E38] transition-transform hover:rotate-0">
            <IkonKulkas className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="font-display text-[22px] font-bold leading-none tracking-[-0.04em] text-biru-tua">
            dietskuy<span className="text-biru">.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
          <Link
            href="/#cara-kerja"
            className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-tinta/65 transition hover:bg-white/60 hover:text-tinta"
          >
            Cara kerja
          </Link>
          <Link
            href="/#cari"
            className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-tinta/65 transition hover:bg-white/60 hover:text-tinta"
          >
            Isi kulkas
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {pengguna ? (
            <>
              <span
                className="hidden max-w-[180px] truncate rounded-full border border-garis bg-white/70 px-3 py-1.5 text-[12px] font-medium text-tinta/65 sm:block"
                title={pengguna.email}
              >
                {pengguna.email}
              </span>
              <form action={keluar}>
                <button
                  type="submit"
                  className="rounded-full border-2 border-garis bg-white px-3.5 py-2 text-[12.5px] font-semibold text-tinta/70 transition hover:border-tinta hover:text-tinta"
                >
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/masuk"
              className="rounded-full px-3 py-2 text-[13px] font-semibold text-tinta/70 transition hover:bg-white/60 hover:text-tinta"
            >
              Masuk
            </Link>
          )}

          <Link
            href="/#cari"
            className="group inline-flex items-center gap-1.5 rounded-full bg-tinta px-3.5 py-2 text-[12.5px] font-semibold text-kuning transition hover:bg-biru-tua"
          >
            Coba gratis
            <IkonPanah className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
