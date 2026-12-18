import type { Metadata } from "next";
import Link from "next/link";

import { HalamanInfo } from "@/components/halaman-info";

export const metadata: Metadata = {
  title: "Syarat",
  description:
    "Syarat pakai dietskuy: kalori dan nutrisi hanya estimasi, bukan saran medis. Cek sendiri bahan dan tingkat kematangan.",
};

export default function HalamanSyarat() {
  return (
    <HalamanInfo
      aktif="/syarat"
      badge="Syarat"
      judul="Syarat pakai dietskuy"
      ringkas="Singkatnya: pakai dietskuy sebagai teman masak, bukan pengganti dokter atau ahli gizi."
      bagian={[
        {
          judul: "Kalori dan nutrisi hanya estimasi",
          isi: (
            <>
              <p>
                Angka kalori, protein, karbohidrat, dan lemak di dietskuy dihitung otomatis oleh AI
                dari daftar bahan dan porsinya. Itu estimasi kasar — bukan hasil uji laboratorium,
                dan bukan saran medis.
              </p>
              <p>
                Kalau kamu punya kondisi khusus (hamil atau menyusui, diabetes, alergi berat,
                gangguan ginjal, atau sedang menjalani terapi tertentu), tanya dokter atau ahli gizi
                dulu sebelum mengikuti resepnya.
              </p>
            </>
          ),
        },
        {
          judul: "Periksa sendiri bahan dan kematangannya",
          isi: (
            <p>
              Pastikan bahan masih layak pakai, tidak kedaluwarsa, dan dimasak sampai matang
              sempurna. Terutama untuk daging, telur, seafood, dan sisa masakan yang sudah disimpan
              beberapa hari. dietskuy tidak bisa menilai kondisi fisik bahanmu.
            </p>
          ),
        },
        {
          judul: "Jawaban AI bisa salah",
          isi: (
            <p>
              AI bisa salah membaca bahan dari foto, salah takar porsi, atau memberi langkah yang
              kurang pas. Baca ulang resepnya sebelum masak, dan jangan pakai dietskuy untuk
              menentukan dosis obat, diet medis, atau penanganan alergi.
            </p>
          ),
        },
        {
          judul: "Harga dan pembayaran",
          isi: (
            <>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>Ketik bahan: gratis, tanpa batas.</li>
                <li>Foto bahan: gratis 2 foto per hari, reset pukul 00.00 WIB.</li>
                <li>
                  Premium: Rp29.000 untuk 60 hari, sekali bayar, tanpa perpanjangan otomatis, 30
                  foto per hari.
                </li>
              </ul>
              <p>
                Pembayaran diproses lewat penyedia pembayaran SumoPod. Premium aktif otomatis
                setelah pembayaran masuk. Kalau sudah bayar tapi belum aktif, lihat{" "}
                <Link
                  href="/refund"
                  className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
                >
                  halaman Refund
                </Link>
                .
              </p>
            </>
          ),
        },
        {
          judul: "Akunmu, tanggung jawabmu",
          isi: (
            <p>
              Jaga kerahasiaan password dan jangan bagikan akun ke orang lain — jatah foto dan status
              Premium menempel di akun itu. Kamu bertanggung jawab atas aktivitas yang terjadi di
              akunmu.
            </p>
          ),
        },
        {
          judul: "Perubahan ketentuan",
          isi: (
            <p>
              Ketentuan ini bisa diperbarui kalau fiturnya berubah. Versi terbaru selalu ada di
              halaman ini. Data yang kami simpan dijelaskan di{" "}
              <Link
                href="/privasi"
                className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
              >
                halaman Privasi
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
