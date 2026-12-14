import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Kontak bantuan — esaid" };

export default function Page() {
  return (
    <InfoPage eyebrow="Bantuan" title="Kontak bantuan" intro="Ada kendala pembayaran, akses, atau hasil penilaian? Kirim detailnya.">
      <>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Email</h2>
          <p className="mt-2">
            <a className="font-semibold text-cobalt underline decoration-cobalt/30 underline-offset-2" href="mailto:bantuan@esaid.id">
              bantuan@esaid.id
            </a>
          </p>
          <p className="mt-2 text-[12.5px] text-muted">
            Sertakan email akun dan ID pesanan (format SP-…) bila kendalanya soal pembayaran. Balasan dalam 1×24 jam
            kerja.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Sebelum menghubungi</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Muat ulang halaman setelah pembayaran QRIS terverifikasi.</li>
            <li>Cek sisa kuota di menu profil atau halaman Akun.</li>
            <li>Pastikan masuk dengan akun yang sama saat membayar.</li>
          </ul>
        </section>
      </>
    </InfoPage>
  );
}
