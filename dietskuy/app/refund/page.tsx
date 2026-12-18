import type { Metadata } from "next";
import Link from "next/link";

import { HalamanInfo } from "@/components/halaman-info";
import { EMAIL_KONTAK } from "@/lib/kontak";

export const metadata: Metadata = {
  title: "Refund",
  description:
    "Cara mengajukan refund Premium dietskuy: hubungi kami maksimal 7 hari setelah pembayaran, diproses maksimal 7 hari kerja.",
};

export default function HalamanRefund() {
  return (
    <HalamanInfo
      aktif="/refund"
      badge="Refund"
      judul="Kalau pembayaran Premium bermasalah"
      ringkas="Sudah bayar tapi Premium belum aktif, atau malah bayar dua kali? Tenang, ada jalurnya."
      bagian={[
        {
          judul: "Kapan bisa ajukan refund",
          isi: (
            <ul className="list-disc space-y-1.5 pl-4">
              <li>Sudah membayar Rp29.000, tetapi Premium tidak aktif di akunmu.</li>
              <li>Bayar ganda — dua pembayaran untuk satu periode Premium yang sama.</li>
            </ul>
          ),
        },
        {
          judul: "Cara ajukan",
          isi: (
            <>
              <p>
                Kirim email ke{" "}
                <a
                  href={`mailto:${EMAIL_KONTAK}`}
                  className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
                >
                  {EMAIL_KONTAK}
                </a>{" "}
                paling lambat 7 hari setelah tanggal pembayaran. Sertakan:
              </p>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>Email yang kamu pakai untuk masuk ke dietskuy.</li>
                <li>Nomor order atau nomor transaksi dari halaman pembayaran.</li>
                <li>Tanggal dan nominal pembayaran.</li>
                <li>Bukti bayar (screenshot atau tangkapan layar).</li>
              </ul>
            </>
          ),
        },
        {
          judul: "Berapa lama prosesnya",
          isi: (
            <p>
              Pengajuan paling lambat 7 hari setelah pembayaran, dan kami proses maksimal 7 hari
              kerja setelah datanya lengkap. Dana dikembalikan ke metode pembayaran asal, jadi waktu
              masuknya bisa beda-beda tergantung bank atau penyedia pembayaran.
            </p>
          ),
        },
        {
          judul: "Kalau cuma belum aktif",
          isi: (
            <p>
              Sering kali tidak perlu refund: Premium-nya tinggal diaktifkan manual. Tulis nomor
              ordermu di email, nanti kami cek dan aktifkan.
            </p>
          ),
        },
        {
          judul: "Kasus lain",
          isi: (
            <p>
              Kalau masalahmu beda dari dua kondisi di atas, tetap email kami. Kami bantu cek satu
              per satu. Aturan pemakaian ada di{" "}
              <Link
                href="/syarat"
                className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
              >
                halaman Syarat
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
