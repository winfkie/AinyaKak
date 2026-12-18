import Link from "next/link";

import { HALAMAN_INFO } from "@/components/halaman-info";
import { IkonKulkas } from "@/components/icons";

export function SiteFooter() {
  return (
    <footer className="border-t border-garis bg-kertas/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="flex items-center gap-2 font-display text-[19px] font-bold tracking-[-0.03em] text-biru-tua">
            <IkonKulkas className="h-5 w-5 text-biru" />
            dietskuy<span className="text-biru">.</span>
          </p>
          <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-tinta/50">
            Resep dari isi kulkas, buat anak kos, dapur keluarga, dan yang lagi jaga asupan.
          </p>
          <nav aria-label="Tautan informasi" className="-ml-2 mt-2.5 flex flex-wrap gap-x-1 gap-y-0.5">
            {HALAMAN_INFO.map((halaman) => (
              <Link
                key={halaman.href}
                href={halaman.href}
                className="rounded-lg px-2 py-1.5 text-[12.5px] font-semibold text-biru-tua/75 transition hover:bg-kuning-muda hover:text-biru-tua"
              >
                {halaman.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="text-[12px] leading-relaxed text-tinta/45 md:text-right">
          <p>Dibuat dengan Next.js. Estimasi gizi bukan pengganti saran ahli gizi.</p>
          <p className="mt-1">&copy; 2026 dietskuy · versi beta</p>
        </div>
      </div>
    </footer>
  );
}
