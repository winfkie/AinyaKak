import Link from "next/link";

import { IkonInfo, IkonPanah } from "@/components/icons";

export type BagianInfo = {
  judul: string;
  isi: React.ReactNode;
};

/** Halaman statis yang saling menautkan. */
export const HALAMAN_INFO = [
  { href: "/tentang", label: "Tentang" },
  { href: "/syarat", label: "Syarat" },
  { href: "/privasi", label: "Privasi" },
  { href: "/refund", label: "Refund" },
  { href: "/premium", label: "Premium" },
];

/**
 * Kerangka halaman info: badge, judul, ringkasan, bagian-bagian, lalu tautan
 * ke halaman lain. Dipakai /tentang, /syarat, /privasi, dan /refund supaya
 * tampilannya sama dan rapi di HP.
 */
export function HalamanInfo({
  badge,
  judul,
  ringkas,
  bagian,
  aktif,
}: {
  badge: string;
  judul: string;
  ringkas: string;
  bagian: BagianInfo[];
  aktif: string;
}) {
  const lain = HALAMAN_INFO.filter((halaman) => halaman.href !== aktif);

  return (
    <main id="konten" className="flex-1 px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-xl">
        <div className="rounded-[26px] border-2 border-garis bg-kertas p-6 shadow-[0_3px_0_0_#e7d9c7] sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-kuning px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-tinta">
            <IkonInfo className="h-3.5 w-3.5" />
            {badge}
          </span>

          <h1 className="mt-3 font-display text-[29px] font-bold leading-[1.08] tracking-[-0.035em] text-biru-tua sm:text-[34px]">
            {judul}
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">{ringkas}</p>

          <div className="mt-6 space-y-5 border-t border-garis pt-5">
            {bagian.map((item) => (
              <section key={item.judul}>
                <h2 className="font-display text-[16.5px] font-bold tracking-[-0.02em] text-biru-tua">
                  {item.judul}
                </h2>
                <div className="mt-1.5 space-y-2 text-[13.5px] leading-relaxed text-tinta/70">
                  {item.isi}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-7 rounded-2xl border border-garis bg-kulkas/40 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-tinta/40">Baca juga</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {lain.map((halaman) => (
                <Link
                  key={halaman.href}
                  href={halaman.href}
                  className="rounded-full border border-garis bg-kertas px-3 py-1.5 text-[12px] font-semibold text-biru-tua transition hover:border-biru hover:bg-kuning-muda"
                >
                  {halaman.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-garis pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-biru-tua transition hover:gap-2"
            >
              <IkonPanah className="h-4 w-4 rotate-180" />
              Kembali
            </Link>
            <span className="text-[11.5px] text-tinta/40">Versi beta</span>
          </div>
        </div>
      </div>
    </main>
  );
}
