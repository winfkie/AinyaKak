import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { IconArrowRight, IconCheck, IconFileText, IconLock, IconMessages, IconSparkles } from "@/components/icons";
import { Meter, ScoreRing } from "@/components/ui";
import { PRICE_SESSION, PRICE_SPRINT } from "@/lib/types";

const BARS = [
  { label: "Struktur & alur", score: 84 },
  { label: "Kedalaman argumen", score: 78 },
  { label: "Relevansi beasiswa", score: 88 },
  { label: "Gaya & kejelasan", score: 81 },
];

const PACKAGES = [
  {
    name: "Gratis",
    price: "Rp0",
    note: "Coba dulu, tanpa kartu.",
    items: ["1× skor ringkas esai", "2 pertanyaan wawancara", "Riwayat tersimpan di akun"],
    cta: "Mulai gratis",
    href: "/esai",
    featured: false,
  },
  {
    name: "Unlock Sesi",
    price: `Rp${PRICE_SESSION.toLocaleString("id-ID")}`,
    note: "Sekali bayar per sesi.",
    items: [
      "Analisis detail per paragraf",
      "Draf rewrite siap pakai",
      "7 pertanyaan + laporan penilaian",
      "Akses permanen untuk sesi itu",
    ],
    cta: "Buka sesi",
    href: "/esai",
    featured: false,
  },
  {
    name: "Paket Sprint",
    price: `Rp${PRICE_SPRINT.toLocaleString("id-ID")}`,
    note: "30 hari, paling hemat.",
    items: [
      "10× evaluasi esai lengkap + rewrite",
      "6× sesi wawancara penuh",
      "Semua jenis beasiswa",
      "Buka sesi aktif sekarang juga",
    ],
    cta: "Ambil paket",
    href: "/esai?upgrade=sprint",
    featured: true,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-white">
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
                {["Gratis dicoba", "Dinilai AI", "Riwayat tersimpan"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <IconCheck className="h-3.5 w-3.5 text-emerald" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="card relative overflow-hidden p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">Laporan penilaian</p>
                    <p className="mt-1 font-serif text-[17px] font-semibold text-carbon">Motivation Letter · LPDP</p>
                    <p className="mt-0.5 text-[11.5px] text-zinc-400">Seleksi 2026</p>
                  </div>
                  <ScoreRing score={82} size={104} />
                </div>

                <div className="mt-4 space-y-2.5">
                  {BARS.map((bar) => (
                    <div key={bar.label}>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-zinc-600">{bar.label}</span>
                        <span className="tnum font-semibold text-carbon">{bar.score}</span>
                      </div>
                      <div className="mt-1">
                        <Meter value={bar.score} tone={bar.score >= 80 ? "emerald" : "navy"} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-line bg-canvas p-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                    Catatan paragraf 3
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-zinc-600">
                    Klaim dampak belum didukung angka. Tambahkan capaian terukur agar argumen lebih kuat.
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-white px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-500">
                    <IconLock className="h-3.5 w-3.5 text-cobalt" /> Draf rewrite
                  </span>
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-cobalt">Terkunci</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Tempel esai",
                body: "Pilih beasiswa dan jenis esai. Minimal 100 kata, maksimal 1.500 kata.",
              },
              {
                title: "Baca catatan",
                body: "Skor lima dimensi, catatan per paragraf, dan risiko yang harus direvisi.",
              },
              {
                title: "Latih wawancara",
                body: "Tujuh pertanyaan adaptif, lalu laporan kekuatan dan langkah perbaikan.",
              },
            ].map((item, index) => (
              <article key={item.title} className="card p-5">
                <span className="step">{index + 1}</span>
                <h2 className="mt-3 font-serif text-[16px] font-semibold text-carbon">{item.title}</h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{item.body}</p>
              </article>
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

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              {PACKAGES.map((pack) => (
                <article
                  key={pack.name}
                  className={`relative flex flex-col rounded-2xl border bg-white p-5 ${
                    pack.featured ? "border-cobalt shadow-lift ring-1 ring-cobalt" : "border-line shadow-card"
                  }`}
                >
                  {pack.featured ? (
                    <span className="absolute -top-2.5 left-5 rounded-full bg-cobalt px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white">
                      Paling hemat
                    </span>
                  ) : null}
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{pack.name}</p>
                  <p className="mt-2 font-serif text-[28px] font-semibold tracking-tight text-carbon">{pack.price}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">{pack.note}</p>
                  <ul className="mt-4 flex-1 space-y-2 text-[12.5px] text-zinc-600">
                    {pack.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={pack.href}
                    className={`mt-5 w-full ${pack.featured ? "btn-primary" : "btn-ghost"}`}
                  >
                    {pack.cta} <IconArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-zinc-400">
              Pembayaran QRIS. Akses menempel ke akun, bukan perangkat — bisa dibuka ulang kapan saja.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-carbon text-white">
              <IconSparkles className="h-3.5 w-3.5" />
            </span>
            <span className="font-serif text-[15px] font-semibold text-carbon">ScholarPrep</span>
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-[12px] text-zinc-500">
            <Link href="/esai" className="transition hover:text-carbon">
              Cek Esai
            </Link>
            <Link href="/wawancara" className="transition hover:text-carbon">
              Wawancara
            </Link>
            <Link href="/akun" className="transition hover:text-carbon">
              Akun
            </Link>
            <Link href="/login" className="transition hover:text-carbon">
              Masuk
            </Link>
          </nav>
          <p className="text-[11px] text-zinc-400">© 2026 ScholarPrep. Seleksi 2026.</p>
        </div>
      </footer>
    </div>
  );
}
