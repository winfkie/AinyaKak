import type { Metadata } from "next";
import Link from "next/link";

import { IkonCentang, IkonKilau, IkonPanah } from "@/components/icons";
import { TombolBayar } from "@/components/tombol-bayar";

export const metadata: Metadata = {
  title: "Premium",
  description: "Paket dietskuy Premium: foto isi kulkas sampai 30 kali sehari, Rp29.000 untuk 2 bulan.",
};

const MANFAAT = [
  "Foto isi kulkas 30 kali sehari (gratis cuma 2).",
  "Resep dan input bahan tetap tanpa batas, seperti biasa.",
  "Jatah foto direset tiap hari pukul 00.00 WIB.",
  "Bantu dietskuy tetap gratis buat yang lain.",
];

export default function HalamanPremium() {
  return (
    <main id="konten" className="flex-1 px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-[26px] border-2 border-garis bg-kertas p-6 shadow-[0_3px_0_0_#e7d9c7] sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-kuning px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-tinta">
            <IkonKilau className="h-3.5 w-3.5" />
            Premium
          </span>

          <h1 className="mt-3 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.035em] text-biru-tua">
            Foto kulkas 30x sehari
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">
            Buat kamu yang masak tiap hari. Foto isi kulkas sepuasnya, tanpa mikir jatah.
          </p>

          <div className="mt-5 rounded-2xl border-2 border-tinta bg-kuning-muda px-4 py-4">
            <div className="flex items-end gap-2">
              <span className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-biru-tua">
                Rp29.000
              </span>
              <span className="pb-1 text-[13px] font-semibold text-tinta/60">/ 2 bulan</span>
            </div>
            <p className="mt-1 text-[12px] text-tinta/55">Setara Rp14.500 per bulan. Sekali bayar, tanpa langganan otomatis.</p>
          </div>

          <ul className="mt-5 space-y-2.5">
            {MANFAAT.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-hijau/12 text-hijau">
                  <IkonCentang className="h-3.5 w-3.5" />
                </span>
                <span className="text-[13.5px] leading-snug text-tinta/75">{item}</span>
              </li>
            ))}
          </ul>

          <TombolBayar />

          <p className="mt-3 text-center text-[11.5px] leading-relaxed text-tinta/45">
            Sebelum bayar, baca{" "}
            <Link
              href="/syarat"
              className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
            >
              Syarat
            </Link>{" "}
            dan{" "}
            <Link
              href="/refund"
              className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
            >
              Refund
            </Link>
            .
          </p>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-garis pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-biru-tua transition hover:gap-2"
            >
              <IkonPanah className="h-4 w-4 rotate-180" />
              Kembali
            </Link>
            <span className="text-[11.5px] text-tinta/40">Gratis tetap 2 foto sehari</span>
          </div>
        </div>
      </div>
    </main>
  );
}
