import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Kebijakan Privasi — esaid" };

export default function Page() {
  return (
    <InfoPage eyebrow="Legal" title="Kebijakan Privasi" intro="Ringkasan data yang diproses dan alasannya.">
      <>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Data yang disimpan</h2>
          <p className="mt-2">
            Email akun, teks esai atau jawaban wawancara yang kamu kirim, skor, serta status pembayaran. Data dipakai
            untuk menampilkan riwayat dan sisa kuota.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Penyimpanan</h2>
          <p className="mt-2">
            Autentikasi dan riwayat disimpan pada Supabase. Hasil evaluasi tamu disimpan sementara di browser dan
            dipindahkan ke akun setelah kamu masuk.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Kontrolmu</h2>
          <p className="mt-2">
            Kamu bisa meminta penghapusan riwayat dan akun melalui halaman Kontak Bantuan.
          </p>
        </section>
      </>
    </InfoPage>
  );
}
