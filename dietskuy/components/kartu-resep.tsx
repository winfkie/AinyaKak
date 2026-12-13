import { IkonApi, IkonJam, IkonPanahBawah, IkonPorsi, IkonKilau } from "@/components/icons";
import { labelBahan } from "@/lib/rekomendasi";
import type { Hasil } from "@/lib/types";
import { cn } from "@/lib/utils";

const LABEL_PERINGKAT = ["Paling pas", "Hemat bahan", "Alternatif"];

export function KartuResep({
  hasil,
  peringkat,
  punya,
}: {
  hasil: Hasil;
  peringkat: number;
  punya: Set<string>;
}) {
  const { resep, cocok, kurang } = hasil;
  const totalKunci = cocok.length + kurang.length;
  const utama = resep.bahan.filter((b) => !b.bumbu);
  const bumbu = resep.bahan.filter((b) => b.bumbu);
  const semuaCocok = totalKunci > 0 && kurang.length === 0;

  return (
    <article className="flex flex-col rounded-[26px] border border-garis bg-kertas p-5 shadow-kartu sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-kuning/45 text-[28px] ring-1 ring-kuning ring-inset"
        >
          {resep.emoji}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em]",
            peringkat === 1
              ? "bg-kuning text-tinta"
              : "border border-biru/25 bg-biru/10 text-biru-tua",
          )}
        >
          <span className="angka">#{peringkat}</span>
          {LABEL_PERINGKAT[peringkat - 1] ?? "Pilihan"}
        </span>
      </div>

      <h3 className="mt-4 line-clamp-2 min-h-[2.16em] text-[26px] leading-[1.08] text-biru-tua">
        {resep.nama}
      </h3>
      <p className="mt-2 line-clamp-2 min-h-[2lh] text-[13.5px] leading-relaxed text-tinta/65">
        {resep.tagline}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] font-medium text-tinta/60">
        <span className="inline-flex items-center gap-1.5">
          <IkonJam className="h-4 w-4 text-biru" />
          {resep.waktu} menit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <IkonPorsi className="h-4 w-4 text-biru" />
          {resep.porsi} porsi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <IkonApi className="h-4 w-4 text-biru" />
          {resep.tingkat}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-kulkas/80 px-2 py-3 text-center">
        <div className="border-r border-garis/80">
          <p className="angka font-display text-[19px] font-bold leading-none text-biru-tua">
            {resep.gizi.kalori}
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">kkal</p>
        </div>
        <div className="border-r border-garis/80">
          <p className="angka text-[14px] font-bold leading-none text-tinta">{resep.gizi.protein} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">protein</p>
        </div>
        <div className="border-r border-garis/80">
          <p className="angka text-[14px] font-bold leading-none text-tinta">{resep.gizi.karbo} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">karbo</p>
        </div>
        <div>
          <p className="angka text-[14px] font-bold leading-none text-tinta">{resep.gizi.lemak} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">lemak</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-semibold text-tinta/75">
            Bahan utama {cocok.length}/{totalKunci}
          </span>
          <span
            className={cn(
              "font-medium",
              semuaCocok ? "text-hijau" : "text-tinta/45",
            )}
          >
            {semuaCocok ? "lengkap!" : kurang.length > 0 ? `${kurang.length} belum ada` : ""}
          </span>
        </div>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {cocok.map((id) => (
            <li
              key={id}
              className="inline-flex items-center gap-1 rounded-full bg-hijau/10 px-2.5 py-1 text-[11.5px] font-medium text-hijau"
            >
              <span aria-hidden="true" className="text-[10px]">
                ✓
              </span>
              {labelBahan(id)}
            </li>
          ))}
          {kurang.map((id) => (
            <li
              key={id}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-garis px-2.5 py-1 text-[11.5px] font-medium text-tinta/45"
              title="Belum ada di daftar bahanmu"
            >
              <span aria-hidden="true">+</span>
              {labelBahan(id)}
            </li>
          ))}
        </ul>
      </div>

      <details className="group/detail mt-4 border-t border-dashed border-garis pt-1">
        <summary className="flex items-center justify-between gap-2 rounded-lg py-2.5 text-[13px] font-semibold text-biru-tua">
          <span className="whitespace-nowrap">Bahan &amp; cara masak</span>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-tinta/45">
            {resep.bahan.length} bahan · {resep.langkah.length} langkah
            <IkonPanahBawah className="panah h-4 w-4 transition-transform" />
          </span>
        </summary>

        <div className="pb-1">
          <h4 className="mt-2 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
            Bahan utama
          </h4>
          <ul className="mt-1">
            {utama.map((b) => (
              <li
                key={b.nama}
                className="flex items-baseline justify-between gap-3 border-b border-dashed border-garis/70 py-1.5 text-[12.5px] last:border-0"
              >
                <span className="flex items-center gap-2 text-tinta/85">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      b.id && punya.has(b.id) ? "bg-kuning ring-2 ring-kuning/40" : "bg-garis",
                    )}
                  />
                  {b.nama}
                </span>
                <span className="shrink-0 text-right text-[11.5px] text-tinta/50">{b.jumlah}</span>
              </li>
            ))}
          </ul>

          {bumbu.length > 0 && (
            <>
              <h4 className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
                Bumbu & pelengkap
              </h4>
              <ul className="mt-1">
                {bumbu.map((b) => (
                  <li
                    key={b.nama}
                    className="flex items-baseline justify-between gap-3 border-b border-dashed border-garis/70 py-1.5 text-[12.5px] last:border-0"
                  >
                    <span className="text-tinta/75">{b.nama}</span>
                    <span className="shrink-0 text-right text-[11.5px] text-tinta/45">{b.jumlah}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h4 className="mt-5 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
            Cara masak
          </h4>
          <ol className="mt-2 space-y-2.5">
            {resep.langkah.map((langkah, i) => (
              <li key={langkah} className="flex gap-2.5 text-[12.5px] leading-relaxed text-tinta/75">
                <span className="angka mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-biru/15 text-[10px] font-bold text-biru-tua">
                  {i + 1}
                </span>
                <span>{langkah}</span>
              </li>
            ))}
          </ol>

          <h4 className="mt-5 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
            Nutrisi per porsi
          </h4>
          <dl className="mt-2 grid grid-cols-3 gap-1.5">
            {[
              { label: "Kalori", nilai: `${resep.gizi.kalori} kkal` },
              { label: "Protein", nilai: `${resep.gizi.protein} g` },
              { label: "Karbo", nilai: `${resep.gizi.karbo} g` },
              { label: "Lemak", nilai: `${resep.gizi.lemak} g` },
              { label: "Serat", nilai: `${resep.gizi.serat} g` },
              { label: "Natrium", nilai: `${resep.gizi.natrium} mg` },
            ].map((n) => (
              <div key={n.label} className="rounded-xl bg-kulkas/70 px-2 py-2 text-center">
                <dt className="text-[10px] uppercase tracking-wide text-tinta/45">{n.label}</dt>
                <dd className="angka mt-0.5 text-[12.5px] font-semibold text-tinta">{n.nilai}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-3 flex gap-2 rounded-xl bg-kuning-muda/70 p-3 text-[12px] leading-relaxed text-tinta/75">
            <IkonKilau className="mt-0.5 h-4 w-4 shrink-0 text-biru-tua" />
            <span>
              <span className="font-semibold text-biru-tua">Tips: </span>
              {resep.tips}
            </span>
          </p>

          <p className="mt-3 text-[11px] text-tinta/40">Alat: {resep.alat.join(", ")}</p>
        </div>
      </details>
    </article>
  );
}
