import type { Metadata } from "next";
import Link from "next/link";

import { HalamanInfo } from "@/components/halaman-info";
import { EMAIL_KONTAK } from "@/lib/kontak";

export const metadata: Metadata = {
  title: "Tentang",
  description:
    "dietskuy adalah web rekomendasi 3 resep berbasis AI dari bahan yang ada di kulkas. Proyek mahasiswa Bisnis Digital.",
};

export default function HalamanTentang() {
  return (
    <HalamanInfo
      aktif="/tentang"
      badge="Tentang"
      judul="Masak dari isi kulkas, tanpa bingung"
      ringkas="dietskuy adalah web rekomendasi 3 resep berbasis AI dari bahan yang ada di kulkas. Proyek mahasiswa Bisnis Digital."
      bagian={[
        {
          judul: "Apa itu dietskuy",
          isi: (
            <p>
              Tulis bahan yang ada di kulkas — atau foto isinya — lalu pilih profil masakmu. dietskuy
              membalas dengan 3 rekomendasi resep lengkap: bahan, langkah, kalori, dan nutrisi per
              porsi. Tidak perlu buka banyak tab cuma buat mikir mau masak apa.
            </p>
          ),
        },
        {
          judul: "Buat siapa",
          isi: (
            <ul className="list-disc space-y-1.5 pl-4">
              <li>Anak kos yang peralatannya cuma rice cooker dan satu panci.</li>
              <li>Dapur keluarga yang mau menghabiskan sisa bahan biar tidak basi.</li>
              <li>Yang lagi jaga asupan dan pengin tahu kira-kira kalorinya berapa.</li>
            </ul>
          ),
        },
        {
          judul: "Dibuat oleh",
          isi: (
            <p>
              dietskuy adalah proyek mahasiswa Bisnis Digital. Masih versi beta, jadi tampilan dan
              fiturnya bisa berubah. Kalau ada yang aneh atau kurang pas, kabari kami — masukanmu
              sangat membantu.
            </p>
          ),
        },
        {
          judul: "Harga",
          isi: (
            <>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>Ketik bahan: gratis, tanpa batas.</li>
                <li>Foto bahan: gratis 2 foto per hari.</li>
                <li>
                  Premium: Rp29.000 untuk 60 hari, sekali bayar, tanpa perpanjangan otomatis, 30 foto
                  per hari.
                </li>
              </ul>
              <p>
                Jatah foto direset tiap hari pukul 00.00 WIB.{" "}
                <Link
                  href="/premium"
                  className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
                >
                  Lihat halaman Premium
                </Link>
                .
              </p>
            </>
          ),
        },
        {
          judul: "Hubungi kami",
          isi: (
            <p>
              Pertanyaan, masukan, atau urusan pembayaran:{" "}
              <a
                href={`mailto:${EMAIL_KONTAK}`}
                className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
              >
                {EMAIL_KONTAK}
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
