import { Workspace } from "@/components/Workspace";
import { LogoutButton } from "@/components/LogoutButton";
import { ScoreRing } from "@/components/ui";
import {
  IconArrowRight,
  IconCheck,
  IconLock,
  IconMessages,
  IconSparkles,
} from "@/components/icons";
import { getAuthUser } from "@/lib/supabase/server";
import { PRICE_IDR } from "@/lib/types";

export const dynamic = "force-dynamic";

const RUBRIC = [
  ["Struktur & Alur", 22],
  ["Kedalaman Argumen", 26],
  ["Relevansi Beasiswa", 20],
  ["Gaya & Kejelasan", 16],
  ["Dampak & Kontribusi", 16],
] as const;

const PREVIEW = [
  ["Struktur & alur", 78],
  ["Kedalaman argumen", 71],
  ["Relevansi beasiswa", 88],
] as const;

const price = `Rp${PRICE_IDR.toLocaleString("id-ID")}`;

export default async function HomePage() {
  const user = await getAuthUser();
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <a href="#top" className="group flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-gradient-to-br from-[#2749A3] to-[#14275E] font-serif text-[19px] font-semibold text-white shadow-navy">
              S
            </span>
            <span className="leading-tight">
              <span className="block font-serif text-[17px] font-semibold tracking-tight text-ink">
                ScholarPrep
              </span>
              <span className="block text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Beasiswa Prep Studio
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-6 text-[12.5px] font-medium text-slate-600 md:flex">
            <a href="#workspace" className="transition hover:text-navy">
              Latihan
            </a>
            <a href="#rubrik" className="transition hover:text-navy">
              Rubrik
            </a>
            <a href="#harga" className="transition hover:text-navy">
              Harga
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
              Seleksi 2026
            </span>

            {user ? (
              <div className="flex items-center gap-2">
                <a
                  href="/akun"
                  className="hidden max-w-[180px] truncate text-[12px] font-medium text-ink transition hover:text-navy sm:block"
                  title={user.email}
                >
                  {user.name}
                </a>
                <LogoutButton className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:border-slate-300" />
              </div>
            ) : (
              <a
                href="/login?redirect=/"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-ink transition hover:border-navy/30 hover:text-navy"
              >
                Masuk
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* ------------------------------- hero ------------------------------- */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 hero-wash" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grid-paper mask-fade-b opacity-70"
          />

          <div className="relative mx-auto max-w-6xl px-5 pb-12 pt-12 sm:pt-16 lg:pb-16 lg:pt-20">
            <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
              <div className="animate-fade-up">
                <span className="inline-flex items-center gap-2 rounded-full border border-navy/15 bg-white/80 px-3 py-1.5 text-[11.5px] font-semibold text-navy shadow-sm backdrop-blur">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald" />
                  </span>
                  Seleksi beasiswa 2026
                </span>

                <h1 className="mt-5 font-serif text-[38px] font-medium leading-[1.03] tracking-[-0.02em] text-ink sm:text-[52px] lg:text-[56px]">
                  Esaimu dinilai.
                  <br />
                  Wawancaramu diuji.
                  <br />
                  <span className="italic text-navy">Sebelum panelis asli.</span>
                </h1>

                <p className="mt-5 max-w-xl text-[15px] leading-[1.75] text-slate-600">
                  ScholarPrep membaca esai beasiswamu seperti panelis seleksi: skor 0-100, catatan
                  kelemahan per paragraf, dan draf perbaikan. Setelah itu, latih wawancara dengan
                  panelis yang mengejar detail jawabanmu — bukan sekadar daftar pertanyaan.
                </p>

                <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <a href="#workspace" className="btn-primary w-full py-3 sm:w-auto">
                    <IconSparkles className="h-4 w-4" />
                    Mulai nilai esai gratis
                    <IconArrowRight className="h-4 w-4 opacity-70" />
                  </a>
                  <a href="#workspace" className="btn-ghost w-full py-3 sm:w-auto">
                    <IconMessages className="h-4 w-4 text-navy" />
                    Coba simulasi wawancara
                  </a>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-slate-500">
                  {[
                    "Gratis dicoba",
                    "2 pertanyaan gratis",
                    `Unlock ${price} via QRIS`,
                    "Esai tidak disimpan",
                  ].map((item) => (
                    <span key={item} className="inline-flex items-center gap-1.5">
                      <IconCheck className="h-3.5 w-3.5 text-emerald" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              {/* ------------------------- sample report ------------------------- */}
              <div className="relative mx-auto w-full max-w-[430px] animate-fade-up [animation-delay:120ms]">
                <div
                  aria-hidden
                  className="absolute -inset-6 rounded-[40px] bg-gradient-to-br from-navy/10 via-transparent to-emerald/10 blur-2xl"
                />
                <div className="relative rounded-[24px] border border-white bg-white/85 p-5 shadow-lift backdrop-blur-md sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="eyebrow">Contoh laporan</p>
                    <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
                      LPDP · Motivation Letter
                    </span>
                  </div>

                  <div className="mt-5 flex items-center gap-4">
                    <ScoreRing score={84} size={112} caption="dari 100" />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald/10 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-emerald ring-1 ring-inset ring-emerald/20">
                        Band kompetitif
                      </span>
                      <h2 className="mt-2 font-serif text-[17px] font-semibold leading-snug text-ink">
                        Argumen kuat, bukti dampak masih tipis.
                      </h2>
                      <p className="mt-1 text-[10.5px] text-slate-500">3 paragraf · 612 kata</p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    {PREVIEW.map(([label, value]) => (
                      <div key={label}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-2">
                          <span className="text-[11.5px] font-medium text-slate-600">{label}</span>
                          <span className="tnum font-mono text-[11px] font-semibold text-ink">{value}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-navy to-emerald"
                            style={{ width: `${value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 rounded-xl border border-slate-200 bg-canvas/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-slate-600">
                        Analisis detail &amp; rewrite
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-navy">
                        <IconLock className="h-3 w-3" /> Terkunci
                      </span>
                    </div>
                    <div aria-hidden className="mt-2.5 space-y-1.5">
                      <div className="h-1.5 w-full rounded-full bg-slate-200" />
                      <div className="h-1.5 w-[88%] rounded-full bg-slate-200" />
                      <div className="h-1.5 w-[72%] rounded-full bg-slate-200" />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-canvas/70 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70">
                    <span className="inline-flex items-center gap-2">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-emerald/10 text-emerald">
                        <IconCheck className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[11px] font-semibold text-ink">Sesi wawancara lengkap</span>
                    </span>
                    <span className="whitespace-nowrap text-[10.5px] font-medium text-slate-500">
                      7 pertanyaan · laporan penilaian
                    </span>
                  </div>

                  <p className="mt-2.5 text-center text-[10.5px] text-slate-400">
                    Skor &amp; 2 ringkasan gratis · detail {price}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------ rubric ------------------------------ */}
        <section id="rubrik" className="relative mx-auto max-w-6xl scroll-mt-24 px-5 pb-12">
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/70 shadow-sm backdrop-blur">
            <div className="grid grid-cols-2 gap-px bg-slate-200/70 sm:grid-cols-5">
              {RUBRIC.map(([label, weight], index) => (
                <div key={label} className="bg-white/90 px-4 py-3.5">
                  <p className="font-mono text-[10px] font-semibold text-slate-400">0{index + 1}</p>
                  <p className="mt-1 text-[12.5px] font-semibold leading-snug text-ink">{label}</p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-slate-500">{weight} poin</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end border-t border-slate-200/70 bg-canvas/60 px-4 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                total 100 poin
              </p>
            </div>
          </div>
        </section>

        {/* ----------------------------- workspace ---------------------------- */}
        <section id="workspace" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Studio latihan</p>
              <h2 className="mt-2 font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[30px]">
                Pilih latihanmu hari ini
              </h2>
            </div>
            <p className="max-w-sm text-[12.5px] leading-relaxed text-slate-500">
              Dua alur, satu tujuan: membuat jawabanmu terukur sebelum menghadapi panelis sebenarnya.
            </p>
          </div>
          <Workspace />
        </section>

        {/* ------------------------------- price ------------------------------ */}
        <section id="harga" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="card flex flex-col p-6">
              <p className="eyebrow">Gratis</p>
              <h3 className="mt-2 font-serif text-xl font-semibold text-ink">Coba tanpa bayar</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                Skor total, dua ringkasan, dan dua pertanyaan wawancara pertama terbuka penuh.
              </p>
              <div className="mt-auto pt-5">
                <p className="font-serif text-[28px] font-semibold text-ink">Rp0</p>
                <a href="#workspace" className="btn-ghost mt-4 w-full">
                  Mulai sekarang
                </a>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#1B3378] via-[#1E3A8A] to-[#14275E] p-6 text-white shadow-lift">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald/25 blur-2xl"
              />
              <div className="relative flex h-full flex-col">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/70">
                    Sekali bayar
                  </p>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/80 ring-1 ring-inset ring-white/15">
                    QRIS
                  </span>
                </div>
                <h3 className="mt-2 font-serif text-xl font-semibold">Buka hasil lengkap</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                  Analisis detail per paragraf, draf rewrite, sesi wawancara penuh 7 pertanyaan, dan
                  laporan penilaian.
                </p>
                <div className="mt-auto pt-5">
                  <p className="font-serif text-[28px] font-semibold">{price}</p>
                  <a href="#workspace" className="btn-accent mt-4 w-full">
                    Pilih latihan dulu
                    <IconArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy-deep text-white">
        <div className="mx-auto max-w-6xl px-5 py-12">
          <div className="grid gap-10 sm:grid-cols-[1.6fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-white/10 font-serif text-[19px] font-semibold text-white ring-1 ring-inset ring-white/15">
                  S
                </span>
                <span className="font-serif text-[17px] font-semibold">ScholarPrep</span>
              </div>
              <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-white/65">
                Studio latihan esai dan wawancara beasiswa. Dibangun untuk seleksi yang jujur menilai
                bukti, bukan janji.
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
                Mulai dari sini
              </p>
              <ul className="mt-3 space-y-2 text-[12.5px] text-white/70">
                <li>
                  <a href="#workspace" className="transition hover:text-white">
                    Cek skor esai
                  </a>
                </li>
                <li>
                  <a href="#workspace" className="transition hover:text-white">
                    Simulasi wawancara
                  </a>
                </li>
                <li>
                  <a href="#rubrik" className="transition hover:text-white">
                    Rubrik penilaian
                  </a>
                </li>
                <li>
                  <a href="#harga" className="transition hover:text-white">
                    Harga &amp; akses
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-relaxed text-white/40">
              © 2026 ScholarPrep · Alat latihan mandiri, bukan afiliasi resmi pemberi beasiswa.
            </p>
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-white/30">
              Seleksi beasiswa 2026
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
