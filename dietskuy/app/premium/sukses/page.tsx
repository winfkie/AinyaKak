import type { Metadata } from "next";
import Link from "next/link";

import { IkonCentang, IkonJam, IkonPanah } from "@/components/icons";

export const metadata: Metadata = {
  title: "Pembayaran diterima",
  description: "Status pembayaran Premium dietskuy.",
  robots: { index: false, follow: false },
};

const LANGKAH = [
  "Selesaikan pembayaran QRIS kalau halamannya masih terbuka.",
  "Premium aktif otomatis begitu pembayaran terkonfirmasi, biasanya di bawah satu menit.",
  "Balik ke beranda, jatah foto langsung jadi 30 per hari.",
];

export default function HalamanPremiumSukses() {
  return (
    <main id="konten" className="flex-1 px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-[26px] border-2 border-garis bg-kertas p-6 shadow-[0_3px_0_0_#e7d9c7] sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-hijau/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-hijau">
            <IkonCentang className="h-3.5 w-3.5" />
            Pembayaran diterima
          </span>

          <h1 className="mt-3 font-display text-[30px] font-bold leading-[1.08] tracking-[-0.035em] text-biru-tua">
            Makasih! Pembayaranmu sedang diproses
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">
            Kami menunggu konfirmasi dari penyedia pembayaran. Halaman ini cuma menampilkan status —
            Premium diaktifkan otomatis dari server setelah pembayaran benar-benar masuk.
          </p>

          <div className="mt-5 rounded-2xl border-2 border-garis bg-kuning-muda/60 px-4 py-4">
            <div className="flex items-center gap-2">
              <IkonJam className="h-4 w-4 text-biru-tua" />
              <span className="text-[12.5px] font-bold uppercase tracking-[0.1em] text-biru-tua">
                Langkah berikutnya
              </span>
            </div>
            <ol className="mt-2.5 space-y-2">
              {LANGKAH.map((item, urutan) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-kertas text-[11px] font-bold text-biru-tua">
                    {urutan + 1}
                  </span>
                  <span className="text-[13px] leading-snug text-tinta/75">{item}</span>
                </li>
              ))}
            </ol>
          </div>

          <p className="mt-4 rounded-xl bg-tinta/[0.04] px-3.5 py-3 text-[12px] leading-snug text-tinta/60">
            Kalau setelah beberapa menit jatah foto masih 2, coba muat ulang halaman beranda dulu.
            Masih sama? Hubungi kami sambil bawa kode pesanan dari halaman pembayaran.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-tinta bg-kuning px-5 py-3.5 text-[15px] font-bold text-tinta shadow-[0_3px_0_0_#232e38] transition active:translate-y-[2px] active:shadow-none"
          >
            Balik ke beranda
            <IkonPanah className="h-4 w-4" />
          </Link>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-garis pt-4">
            <Link
              href="/premium"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-biru-tua transition hover:gap-2"
            >
              <IkonPanah className="h-4 w-4 rotate-180" />
              Halaman Premium
            </Link>
            <span className="text-[11.5px] text-tinta/40">Sekali bayar, 60 hari</span>
          </div>
        </div>
      </div>
    </main>
  );
}
