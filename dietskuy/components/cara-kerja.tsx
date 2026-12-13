import { IkonCentang, IkonInfo, IkonMangkuk } from "@/components/icons";

const LANGKAH = [
  {
    judul: "Tulis isi kulkas",
    isi: "Cukup bahan yang benar-benar ada. Tidak perlu daftar belanja lengkap.",
  },
  {
    judul: "Pilih profilmu",
    isi: "Anak kos, dapur keluarga, atau lagi diet. Tiap profil punya prioritas beda.",
  },
  {
    judul: "Masak 3 pilihan",
    isi: "Bahan, langkah, kalori, dan nutrisi langsung kebuka di kartu resep.",
  },
];

export function CaraKerja() {
  return (
    <section id="cara-kerja" className="scroll-mt-20 border-t border-garis/70">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-6 md:grid-cols-[0.9fr_1.1fr] md:items-end">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-biru-tua/55">
              Cara kerja
            </p>
            <h2 className="mt-2 max-w-[18ch] text-[30px] leading-[1.02] text-biru-tua sm:text-[38px]">
              Tiga langkah, nggak sampai satu menit.
            </h2>
          </div>
          <p className="max-w-[52ch] text-[13.5px] leading-relaxed text-tinta/55 md:justify-self-end">
            Resepnya disusun AI dari bahan yang kamu tulis atau foto, lalu dicek ulang sama kami.
            Kalau AI sedang rewel, kamu masih dapat ide dari resep lokal kami.
          </p>
        </div>

        <div className="relative mt-12">
          <div
            aria-hidden="true"
            className="absolute left-[6%] right-[6%] top-6 hidden border-t-2 border-dashed border-biru/35 sm:block"
          />
          <ol className="grid gap-9 sm:grid-cols-3 sm:gap-8">
            {LANGKAH.map((langkah, i) => (
              <li key={langkah.judul} className="relative">
                <span
                  className={`angka relative z-10 grid h-12 w-12 place-items-center rounded-2xl border-2 border-tinta bg-kuning font-display text-[17px] font-bold text-tinta shadow-[3px_3px_0_0_#232E38] ${
                    i === 1 ? "rotate-2" : "-rotate-2"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 text-[20px] leading-tight text-biru-tua">{langkah.judul}</h3>
                <p className="mt-1.5 max-w-[32ch] text-[13px] leading-relaxed text-tinta/55">
                  {langkah.isi}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-12 flex flex-col gap-4 rounded-2xl border border-garis bg-kertas/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <IkonInfo className="mt-0.5 h-4 w-4 shrink-0 text-biru-tua" />
            <p className="max-w-lg text-[12.5px] leading-relaxed text-tinta/60">
              Bahan yang cocok ditandai hijau, yang belum ada ditandai putus-putus. Kamu tetap bisa
              masak resep nomor satu walau satu-dua bahan perlu dibeli.
            </p>
          </div>
          <ul className="flex flex-wrap gap-3 text-[11.5px] font-medium text-tinta/55">
            <li className="inline-flex items-center gap-1.5">
              <IkonCentang className="h-3.5 w-3.5 text-hijau" strokeWidth={2.6} />
              ada di kulkas
            </li>
            <li className="inline-flex items-center gap-1.5">
              <IkonMangkuk className="h-3.5 w-3.5 text-biru" />
              perlu dibeli
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
