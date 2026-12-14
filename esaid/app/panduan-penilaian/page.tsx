import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Panduan penilaian esai dan wawancara — esaid" };

export default function Page() {
  return (
    <InfoPage eyebrow="Panduan" title="Panduan penilaian esai dan wawancara" intro="Skor dibuat dengan rubrik tetap supaya hasil antar sesi bisa dibandingkan.">
      <>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Rubrik esai (100 poin)</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Struktur &amp; alur — 22 poin</li>
            <li>Kedalaman argumen — 26 poin</li>
            <li>Relevansi beasiswa — 20 poin</li>
            <li>Gaya &amp; kejelasan — 16 poin</li>
            <li>Dampak &amp; kontribusi — 18 poin</li>
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Wawancara</h2>
          <p className="mt-2">
            Tujuh pertanyaan adaptif: motivasi, kesiapan studi, rencana kontribusi, dan ketahanan menghadapi kendala.
            Laporan akhir menilai kejelasan jawaban, kedalaman bukti, dan kesesuaian dengan tujuan beasiswa.
          </p>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-[16px] font-semibold text-carbon">Batas yang perlu diketahui</h2>
          <p className="mt-2">
            Penilaian ini alat latihan, bukan keputusan seleksi resmi. Gunakan catatan revisi sebagai bahan perbaikan
            draf, lalu verifikasi persyaratan langsung di laman resmi penyedia beasiswa.
          </p>
        </section>
      </>
    </InfoPage>
  );
}
