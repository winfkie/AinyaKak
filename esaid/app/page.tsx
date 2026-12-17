import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { PackageGrid } from "@/components/PackageGrid";
import { SiteFooter } from "@/components/SiteFooter";
import { ReportPreview } from "@/components/ReportPreview";
import { Faq } from "@/components/Faq";
import { IconArrowRight, IconCheck, IconFileText, IconMessages } from "@/components/icons";

// Status login & kuota dibaca dari cookie: jangan diprasimpan sebagai HTML statis.
export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <SiteHeader />

      <main>
        <section className="hero-wash border-b border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <p className="eyebrow">Seleksi 2026 · Penilaian standar</p>
              <h1 className="mt-3 font-serif text-[34px] leading-[1.08] tracking-tight text-carbon sm:text-[46px]">
                Esaimu dinilai.
                <br />
                Wawancaramu diuji.
              </h1>
              <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-muted sm:text-[15px]">
                Skor 0–100 dengan catatan per paragraf, draf rewrite, dan simulasi wawancara tujuh pertanyaan bersama
                panelis AI. Semua sebelum panelis asli membaca berkasmu.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link href="/esai" className="btn-primary">
                  <IconFileText className="h-4 w-4" /> Cek esai sekarang
                </Link>
                <Link href="/wawancara" className="btn-ghost">
                  <IconMessages className="h-4 w-4" /> Coba wawancara
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-zinc-500">
                {["Gratis dicoba", "Penilaian AI terstandar", "Riwayat tersimpan"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <IconCheck className="h-3.5 w-3.5 text-emerald" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <ReportPreview />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Tempel esai",
                body: "Pilih beasiswa dan jenis esai. Minimal 100 kata, maksimal 1.500 kata.",
                href: "/esai",
              },
              {
                title: "Baca catatan",
                body: "Skor lima dimensi, catatan per paragraf, dan risiko yang harus direvisi.",
                href: "/esai",
              },
              {
                title: "Latih wawancara",
                body: "Tujuh pertanyaan adaptif, lalu laporan kekuatan dan langkah perbaikan.",
                href: "/wawancara",
              },
            ].map((item, index) => (
              <Link
                key={item.title}
                href={item.href}
                className="card group p-5 transition duration-300 ease-out hover:-translate-y-1 hover:border-cobalt/40 hover:shadow-md"
              >
                <span className="step transition duration-300 group-hover:bg-cobalt group-hover:text-white group-hover:ring-4 group-hover:ring-cobalt/15">
                  {index + 1}
                </span>
                <h2 className="mt-3 flex items-center gap-1.5 font-serif text-[16px] font-semibold text-carbon">
                  {item.title}
                  <IconArrowRight className="h-3.5 w-3.5 -translate-x-1 text-cobalt opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{item.body}</p>
              </Link>
            ))}
          </div>
        </section>

        <section id="paket" className="border-t border-line bg-canvas">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="max-w-xl">
              <p className="eyebrow">Pilihan paket</p>
              <h2 className="mt-2 font-serif text-[26px] leading-tight tracking-tight text-carbon sm:text-[32px]">
                Bayar hanya saat butuh akses penuh.
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                Coba gratis dulu. Saat siap, buka satu sesi atau ambil paket bulanan untuk latihan berulang.
              </p>
            </div>

            <PackageGrid />
          </div>
        </section>

        <Faq />
      </main>

      <SiteFooter />
    </div>
  );
}
