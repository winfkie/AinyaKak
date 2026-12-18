"use client";

import { useState } from "react";
import { IconChevronDown } from "./icons";

const FAQ: { question: string; answer: string }[] = [
  {
    question: "Apa bedanya percobaan gratis, Unlock Sesi, dan Paket Sprint?",
    answer:
      "Percobaan gratis memberi batas awal terbatas: satu skor ringkas esai dan dua pertanyaan wawancara. Unlock Sesi membuka satu sesi esai atau wawancara secara permanen. Paket Sprint berlaku 30 hari dengan 10 evaluasi esai lengkap dan 6 sesi wawancara penuh.",
  },
  {
    question: "Bagaimana kuota esai dan wawancara dihitung?",
    answer:
      "Setiap evaluasi esai lengkap dan setiap sesi wawancara memakai satu kuota. Percobaan gratis tidak mengembalikan kuota setelah dipakai, sedangkan sisa kuota paket terlihat di menu profil dan halaman Akun.",
  },
  {
    question: "Apakah esai dan riwayat saya tersimpan?",
    answer:
      "Ya. Setelah masuk, skor, catatan, dan riwayat wawancara tersimpan di akunmu sehingga bisa dibuka kembali kapan pun dari halaman Cek Esai atau Wawancara.",
  },
  {
    question: "Bagaimana cara pembayaran QRIS bekerja?",
    answer:
      "Pilih paket, lalu pindai kode QRIS yang muncul dengan aplikasi bank atau e-wallet. Akses terbuka otomatis setelah pembayaran terverifikasi. Di lingkungan uji lokal, tombol simulasi pembayaran tersedia untuk mencoba alur yang sama.",
  },
  {
    question: "Apakah penilaiannya menggantikan panelis resmi?",
    answer:
      "Tidak. Laporan esaid adalah latihan terukur berbasis rubrik lima dimensi untuk memperbaiki draf sebelum dibaca panelis resmi. Keputusan seleksi tetap berada di tangan penyelenggara beasiswa.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="faq" className="border-t border-line bg-canvas">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-xl">
          <p className="eyebrow">Pertanyaan umum</p>
          <h2 className="mt-2 font-serif text-[26px] leading-tight tracking-tight text-carbon sm:text-[32px]">
            Hal yang sering ditanyakan.
          </h2>
        </div>

        <div className="mt-6 space-y-2.5">
          {FAQ.map((item, index) => {
            const expanded = open === index;
            return (
              <div key={item.question} className="card overflow-hidden p-0">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`faq-panel-${index}`}
                  onClick={() => setOpen(expanded ? null : index)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
                >
                  <span className="text-[13px] font-semibold leading-snug text-carbon">{item.question}</span>
                  <IconChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded ? (
                  <p
                    id={`faq-panel-${index}`}
                    className="border-t border-line px-4 py-3 text-[12.5px] leading-relaxed text-muted sm:px-5"
                  >
                    {item.answer}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
