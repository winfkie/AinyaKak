import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Syarat & Ketentuan — esaid" };

export default function Page() {
  return (
    <InfoPage eyebrow="Legal" title="Syarat & Ketentuan" intro="Dengan menggunakan esaid, kamu menyetujui ketentuan berikut.">
      <>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Layanan</h2>
          <p className="mt-2">
            esaid memberi penilaian latihan esai dan simulasi wawancara beasiswa. Hasil bersifat edukatif dan
            tidak menjamin kelulusan seleksi.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Akun &amp; pembayaran</h2>
          <p className="mt-2">
            Akses premium menempel pada akun yang melakukan pembayaran QRIS. Paket Sprint berlaku 30 hari sejak
            pembayaran terverifikasi. Kredit yang belum terpakai tidak dapat dipindahtangankan.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Penggunaan wajar</h2>
          <p className="mt-2">
            Dilarang mengunggah karya orang lain sebagai milik sendiri atau menyalahgunakan layanan untuk konten yang
            melanggar hukum.
          </p>
        </section>
      </>
    </InfoPage>
  );
}
