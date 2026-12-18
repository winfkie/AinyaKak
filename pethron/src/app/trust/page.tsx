import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  HelpCircle,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Trust, Privasi & Bantuan",
  description: "Komitmen keamanan data, kebijakan privasi rekaman suara, FAQ, dan pusat bantuan Pethron.",
};

const PRIVACY_PILLARS = [
  {
    icon: Mic,
    title: "Audio & Ide Pitch Tidak Dijual",
    body: "Pemrosesan suara berlangsung real-time melalui browser kamu. Teks transkrip hanya dikirim ke AI untuk dianalisis dan tidak dipakai melatih model publik.",
  },
  {
    icon: Lock,
    title: "Penyimpanan Lokal (Guest Mode)",
    body: "Riwayat latihan dan skor tersimpan langsung di browser perangkat kamu. Kamu punya kendali penuh untuk menghapus seluruh data kapan saja dalam 1 klik.",
  },
  {
    icon: CreditCard,
    title: "Transaksi QRIS Terenkripsi",
    body: "Pethron tidak pernah menyimpan PIN, password m-banking, atau kredensial e-wallet kamu. Seluruh pembayaran diproses lewat gerbang QRIS resmi Sumopod.",
  },
];

const FAQS = [
  {
    q: "Apakah ide startup atau materi lomba saya aman dari kebocoran?",
    a: "Aman. Kami merancang Pethron dengan prinsip privacy-first. Transkrip pitch dan catatan deck tidak dipublikasikan dan tidak dibagikan ke pihak ketiga mana pun di luar pemrosesan analisis sesi kamu.",
  },
  {
    q: "Kenapa transkrip suara kadang salah tangkap saat saya campur Bahasa Indonesia dan Inggris?",
    a: "Pengenalan suara menggunakan mesin Speech Recognition bawaan browser yang bekerja optimal pada satu bahasa utama. Jika kamu berbicara bilingual (Indonesia-Inggris), pilih bahasa Indonesia di tahap Kalibrasi agar kata serapan Inggris tetap tertangkap rapi, lalu edit teks jika perlu sebelum analisis.",
  },
  {
    q: "Bagaimana jika cache browser saya terhapus saat memakai Guest Mode?",
    a: "Pada Guest Mode, data tersimpan di penyimpanan lokal browser (localStorage). Jika kamu ingin menyimpan progres secara permanen atau mengaksesnya di perangkat lain, silakan buat akun gratis agar riwayat otomatis tersinkronisasi.",
  },
  {
    q: "Berapa lama paket Solo Pass aktif setelah pembayaran QRIS?",
    a: "Otomatis aktif dalam hitungan detik setelah sistem menerima status pembayaran PAID. Jika ada kendala verifikasi, kamu bisa menekan tombol Cek Status di modal pembayaran atau menghubungi tim dukungan kami.",
  },
  {
    q: "Apakah langganan bulanan bisa dibatalkan sewaktu-waktu?",
    a: "Bisa. Tidak ada ikatan kontrak jangka panjang. Jika masa aktif berakhir dan tidak diperpanjang, akun akan kembali ke paket Free tanpa menghapus riwayat latihan sebelumnya.",
  },
];

export default function TrustPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      {/* HEADER */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1 text-xs font-semibold text-sky-dark">
          <ShieldCheck className="h-3.5 w-3.5 text-sky-dark" /> Trust Center &amp; Customer Care
        </span>
        <h1 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
          Ide kamu rahasia.{" "}
          <span className="font-editorial font-normal text-sky-dark">Kepercayaanmu prioritas kami.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate sm:text-base">
          Transparansi penuh tentang bagaimana Pethron menjaga kerahasiaan materi pitch,
          memproses pembayaran QRIS, dan membantu kamu saat butuh bantuan.
        </p>

        {/* QUICK ANCHOR NAV */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <a
            href="#privacy"
            className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-sky-dark hover:text-sky-dark"
          >
            Kebijakan Privasi
          </a>
          <a
            href="#faq"
            className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-sky-dark hover:text-sky-dark"
          >
            FAQ Lengkap
          </a>
          <a
            href="#contact"
            className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-sky-dark hover:text-sky-dark"
          >
            Hubungi Tim Kami
          </a>
        </div>
      </div>

      {/* KEBIJAKAN PRIVASI */}
      <section id="privacy" className="mt-14 scroll-mt-24">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-sky-dark" />
          <h2 className="font-display text-2xl font-bold text-ink">Kebijakan Privasi &amp; Keamanan Data</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate">
          Berlaku efektif per November 2026. Kami hanya mengumpulkan data minimum yang diperlukan
          agar simulasi pitch dan evaluasi Q&amp;A berjalan akurat.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {PRIVACY_PILLARS.map((item) => (
            <div key={item.title} className="rounded-3xl tactile-card p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-soft text-sky-dark">
                <item.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-ink">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-3xl border border-line bg-white p-6 space-y-4 text-xs leading-relaxed text-slate">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            <p>
              <strong className="text-ink">Data yang Kami Proses:</strong> Nama dan email saat pendaftaran akun atau penerbitan invoice QRIS, serta teks transkrip pitch yang kamu kirimkan untuk dianalisis.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            <p>
              <strong className="text-ink">Hak Penghapusan Data:</strong> Kamu berhak menghapus riwayat sesi satu per satu di halaman History atau membersihkan seluruh data akun kapan saja tanpa prosedur rumit.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            <p>
              <strong className="text-ink">Syarat Penggunaan Wajar:</strong> Layanan Pethron ditujukan untuk latihan presentasi akademik, kompetisi bisnis, dan pengembangan startup. Dilarang menyalahgunakan endpoint API untuk aktivitas ilegal.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ LENGKAP */}
      <section id="faq" className="mt-14 scroll-mt-24">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-sky-dark" />
          <h2 className="font-display text-2xl font-bold text-ink">Pertanyaan yang Sering Diajukan (FAQ)</h2>
        </div>
        <div className="mt-5 space-y-3">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-line bg-white px-5 py-4 transition hover:border-sky-dark/30"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink">
                {item.q}
                <span className="font-metric text-slate transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 text-xs leading-relaxed text-slate">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* KONTAK DUKUNGAN */}
      <section id="contact" className="mt-14 scroll-mt-24">
        <div className="rounded-3xl border border-sky-dark/20 bg-sky-soft/50 p-6 sm:p-8">
          <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-sky-dark">
                <MessageSquare className="h-3.5 w-3.5" /> Butuh Bantuan Langsung?
              </span>
              <h2 className="mt-3 font-display text-2xl font-bold text-ink">
                Tim Pethron siap bantu sebelum hari-H presentasimu.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate sm:text-sm">
                Ada pertanyaan soal aktivasi Solo Pass, kerja sama tim lomba/inkubator kampus, atau kendala pembayaran QRIS? Hubungi kami dan kami balas maksimal 1x24 jam kerja.
              </p>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate">Email Dukungan</p>
                <a
                  href="mailto:cyraptoryoa@gmail.com"
                  className="mt-1 inline-flex items-center gap-2 text-sm font-bold text-sky-dark hover:underline"
                >
                  <Mail className="h-4 w-4" /> cyraptoryoa@gmail.com
                </a>
              </div>
              <div className="border-t border-line pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate">Jam Operasional</p>
                <p className="mt-0.5 text-xs text-ink">Senin – Sabtu, 09.00 – 21.00 WIB</p>
              </div>
              <Link
                href="/studio"
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-xs font-bold text-white transition hover:bg-ink-hover"
              >
                Kembali ke Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
