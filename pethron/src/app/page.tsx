import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  Gauge,
  GraduationCap,
  MessagesSquare,
  Mic,
  Rocket,
  ShieldCheck,
  Timer,
  Wand2,
} from "lucide-react";
import ScorecardPreview from "@/components/ScorecardPreview";

const STEPS = [
  {
    icon: Gauge,
    title: "Set the stage dulu",
    body: "Pilih jenis sesi, durasi, bahasa, dan persona juri. Spill ringkasan deck kamu atau pakai sample deck yang udah siap.",
    tag: "30 detik",
  },
  {
    icon: Mic,
    title: "Spill ide kamu di sini",
    body: "Rekam pitch langsung pakai mic browser. Transkrip muncul live, timer jalan, waveform ikut gerak. Lagi di tempat ramai? Ketik aja.",
    tag: "3-15 menit",
  },
  {
    icon: MessagesSquare,
    title: "Q&A bareng juri AI",
    body: "Dapet skor delivery, audit filler words, rewrite kalimat goyang, plus 3 pertanyaan tajam & Golden Answer biar makin pede.",
    tag: "real-time",
  },
];

const FEATURES = [
  {
    icon: BrainCircuit,
    title: "Skor yang nggak ngarang",
    body: "Readiness 0-10 dihitung dari tempo WPM, filler words, kejelasan, dan alur Problem ke Solution hingga Business Model.",
  },
  {
    icon: Wand2,
    title: "Glow-up kalimat shaky",
    body: "Kalimat yang masih muter-muter atau terlalu casual dibalikin jadi versi yang lebih tajam & persuasif, tanpa ilangin vibe kamu.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy-first Guest Mode",
    body: "Langsung gas tanpa ribet login. Sesi tersimpan di browser kamu, baru sync ke akun kalau kamu mau simpan permanen.",
  },
  {
    icon: Timer,
    title: "Latihan di sela jadwal",
    body: "Sesi 3 menit buat quick warm-up, 10 menit buat full rehearsal. Bisa banget dipakai dari HP sambil nunggu giliran maju.",
  },
];

const AUDIENCE = [
  { icon: Rocket, label: "Founder muda", detail: "pitch ke VC & inkubator" },
  { icon: GraduationCap, label: "Mahasiswa", detail: "sidang skripsi & PKM" },
  { icon: BadgeCheck, label: "Tim lomba", detail: "business plan & case" },
];

export default function HomePage() {
  return (
    <div className="overflow-hidden">
      {/* HERO */}
      <section className="relative sky-hero-bg">
        <div className="mx-auto grid w-full max-w-6xl items-start gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-24 lg:pt-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full glass-pill px-3.5 py-1.5 text-xs font-bold text-sky-dark">
              <Mic className="h-3.5 w-3.5 text-sky-dark" />
              AI Pitch &amp; Defense Studio · Powered by Gemini 2.5
            </div>

            <h1 className="mt-5 font-display text-[2.5rem] font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]">
              Studio latihan pitching
              <br />
              <span className="font-editorial text-[2.85rem] text-sky-dark sm:text-[3.4rem] lg:text-[3.9rem]">
                dan simulasi sidang AI.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate sm:text-lg">
              Siapkan presentasi yang tajam dan meyakinkan. Latihan mandiri dengan feedback AI yang objektif, audit transkrip real-time, dan simulasi tanya jawab juri yang bikin kamu pede.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/studio"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:bg-ink-hover active:scale-95"
              >
                Gas latihan sekarang
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-lime-main px-6 py-3.5 text-sm font-bold text-ink shadow-sm transition hover:brightness-95 active:scale-95"
              >
                Intip paket &amp; Pro
              </Link>
            </div>

            <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-dark">
                <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Gratis 2 sesi pertama
              </span>
              <span className="text-slate/40">•</span>
              <span>Tanpa login</span>
              <span className="text-slate/40">•</span>
              <span>Mic langsung dari browser</span>
            </p>
          </div>

          <ScorecardPreview />
        </div>
      </section>

      {/* AUDIENCE STRIP */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-dark">
            Dibikin khusus buat yang bentar lagi tampil
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {AUDIENCE.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-soft text-sky-dark">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-bold text-ink">{item.label}</span>
                <span className="text-xs text-slate">· {item.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 STEPS */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-2xl">
          <p className="font-metric text-xs font-bold uppercase tracking-widest text-sky-dark">
            Simple workflow
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Tiga langkah, dari grogi jadi{" "}
            <span className="font-editorial font-normal text-sky-dark">ready to slay.</span>
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate">
            Nggak perlu setup ribet. Buka studio, pilih skenario, dan mulai ngomong.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className="group relative overflow-hidden rounded-3xl tactile-card p-6"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-soft text-sky-dark border border-sky-main/20">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-metric text-xs font-bold text-sky-dark">0{index + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate">{step.body}</p>
              <span className="mt-4 inline-flex rounded-full bg-canvas border border-line px-3 py-1 font-metric text-[10px] font-bold uppercase tracking-wider text-sky-dark">
                {step.tag}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <p className="font-metric text-xs font-bold uppercase tracking-widest text-sky-dark">
                What you get
              </p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Feedback real-time biar pitch kamu{" "}
                <span className="font-editorial font-normal text-sky-dark">makin on-point.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate">
                Bukan cuma bilang &ldquo;bagus, lanjut&rdquo;. Tiap sesi langsung ngasih insight actionable:
                bagian mana yang masih shaky, kalimat mana yang perlu di-polish, plus Golden Answer
                buat pertanyaan paling tricky.
              </p>
              <div className="mt-6 rounded-3xl tactile-card p-5 border-l-4 border-l-sky-dark">
                <p className="text-sm font-bold text-sky-dark flex items-center gap-1.5">
                  <Mic className="h-4 w-4 text-sky-dark" /> Contoh feedback coach
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  &ldquo;Hook kamu udah solid banget, tapi bagian market size masih agak shaky nih — belum
                  ada angka pastinya. Juri pasti nanya &lsquo;ini datanya dari mana?&rsquo;. Let&apos;s add one
                  clear metric!&rdquo;
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-3xl tactile-card p-5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-soft text-sky-dark">
                    <feature.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-ink">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

            {/* TESTIMONI & ULASAN PENGGUNA */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 lg:pt-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-metric text-xs font-bold uppercase tracking-widest text-sky-dark">
              Trusted by presenters
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Dipakai latihan sebelum{" "}
              <span className="font-editorial font-normal text-sky-dark">momen penentuan.</span>
            </h2>
          </div>
          <Link
            href="/trust"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-dark hover:underline"
          >
            Baca kebijakan privasi &amp; keamanan data <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              name: "Nadia Putri",
              role: "Finalis Business Plan Competition",
              quote: "Pertanyaan juri AI-nya kena banget di bagian unit economics yang tadinya luput dari slide tim kami. Pas final beneran ditanyain hal yang mirip!",
              score: "8.8 / 10",
            },
            {
              name: "Raka Pratama",
              role: "Mahasiswa Tingkat Akhir",
              quote: "Suka banget karena bisa latihan tanpa login dulu dan ketahuan kata filler kayak 'eee' atau 'gitu' yang sering keluar pas grogi sidang.",
              score: "8.4 / 10",
            },
            {
              name: "Alya Kusuma",
              role: "Early-Stage Founder",
              quote: "Fitur Golden Answer ngebantu nyusun jawaban 30 detik yang padat dan nggak muter-muter waktu pitching ke mentor inkubator.",
              score: "9.1 / 10",
            },
          ].map((review) => (
            <div key={review.name} className="flex flex-col justify-between rounded-3xl tactile-card p-6">
              <p className="text-sm leading-relaxed text-ink">&ldquo;{review.quote}&rdquo;</p>
              <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                <div>
                  <p className="text-sm font-bold text-ink">{review.name}</p>
                  <p className="text-xs text-slate">{review.role}</p>
                </div>
                <span className="rounded-full bg-sky-soft px-2.5 py-1 font-metric text-[11px] font-bold text-sky-dark">
                  Skor {review.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] px-6 py-12 text-center shadow-xl sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-white/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-60 w-60 rounded-full bg-lime-main/25 blur-3xl" />
          <p className="relative font-metric text-xs font-bold uppercase tracking-widest text-white/90">
            Your stage is waiting
          </p>
          <h2 className="relative mx-auto mt-3 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            Mending grogi sekarang bareng AI, daripada{" "}
            <span className="font-editorial font-normal">blank nanti di depan juri.</span>
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
            Sesi pertama nggak sampai 5 menit. Buka studio, pilih sample deck atau spill ide kamu,
            dan langsung mulai!
          </p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/studio"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:bg-ink-hover sm:w-auto"
            >
              Mulai latihan gratis <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/history"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-lime-main px-6 py-3.5 text-sm font-bold text-ink shadow-md transition hover:brightness-95 sm:w-auto"
            >
              Intip riwayat skor
            </Link>
          </div>
        </div>
      </section>
      {/* INSTAGRAM SHOWCASE */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-24 border-t border-line">
        <div className="flex flex-col items-center text-center">
          <p className="font-metric text-xs font-bold uppercase tracking-widest text-sky-dark">
            Konten Edukasi Pitching
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Tips & Trik di <span className="font-editorial font-normal text-sky-dark">@pethron.pitch</span>
          </h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate">
            Cek konten rutin kami buat mempertajam skill presentasi, storytelling, dan kesiapan mental menghadapi sidang atau juri.
          </p>
          <a
            href="https://instagram.com/pethron.pitch"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:bg-ink-hover"
          >
            Lihat konten di Instagram
          </a>
        </div>
      </section>
    </div>
  );
}

