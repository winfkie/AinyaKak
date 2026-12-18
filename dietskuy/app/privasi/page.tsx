import type { Metadata } from "next";

import { HalamanInfo } from "@/components/halaman-info";
import { EMAIL_KONTAK } from "@/lib/kontak";

export const metadata: Metadata = {
  title: "Privasi",
  description:
    "Foto kulkas tidak disimpan di server dietskuy, hanya dikirim ke layanan AI untuk dibaca. Email dipakai untuk login.",
};

export default function HalamanPrivasi() {
  return (
    <HalamanInfo
      aktif="/privasi"
      badge="Privasi"
      judul="Data kamu, sesingkat mungkin"
      ringkas="Kami hanya menyimpan yang benar-benar perlu supaya aplikasinya jalan. Foto kulkas tidak disimpan."
      bagian={[
        {
          judul: "Foto kulkas tidak disimpan",
          isi: (
            <p>
              Foto yang kamu unggah tidak disimpan di server atau database dietskuy. Foto hanya
              dikirim ke layanan AI untuk dibaca jadi daftar bahan, lalu dibuang setelah jawabannya
              diterima. Di HP, fotonya dikecilkan dulu sebelum dikirim supaya hemat kuota.
            </p>
          ),
        },
        {
          judul: "Email dipakai untuk login",
          isi: (
            <p>
              Email dan password dipakai untuk masuk ke akunmu. Email juga yang mengaitkan jatah
              foto harian dan status Premium ke akun itu. Kami tidak menjual atau membagikan emailmu
              ke pihak lain.
            </p>
          ),
        },
        {
          judul: "Yang kami simpan",
          isi: (
            <ul className="list-disc space-y-1.5 pl-4">
              <li>Email akun (untuk login).</li>
              <li>Jumlah foto yang sudah dipakai hari ini (untuk menghitung jatah).</li>
              <li>Status Premium: sampai tanggal berapa masa aktifnya.</li>
              <li>
                Catatan pembayaran: nomor order, nominal, status, dan nomor transaksi dari penyedia
                pembayaran.
              </li>
            </ul>
          ),
        },
        {
          judul: "Pembayaran",
          isi: (
            <p>
              Pembayaran diproses oleh penyedia pembayaran SumoPod lewat QRIS. dietskuy tidak
              menyimpan nomor kartu, PIN, atau kode QRIS-mu — kami hanya menyimpan nomor order dan
              statusnya.
            </p>
          ),
        },
        {
          judul: "Hapus data",
          isi: (
            <p>
              Mau berhenti dan minta akun beserta datanya dihapus? Kirim email ke{" "}
              <a
                href={`mailto:${EMAIL_KONTAK}`}
                className="font-semibold text-biru-tua underline decoration-kuning decoration-2 underline-offset-2"
              >
                {EMAIL_KONTAK}
              </a>{" "}
              dari email yang kamu pakai untuk daftar.
            </p>
          ),
        },
      ]}
    />
  );
}
