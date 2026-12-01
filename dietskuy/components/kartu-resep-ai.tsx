import { IkonApi, IkonKilau, IkonPiring } from "@/components/icons";
import type { ResepAI } from "@/lib/types";

const EMOJI: [RegExp, string][] = [
  [/ayam|bebek|unggas/i, "🍗"],
  [/telur|omelet|dadar|orak-arik/i, "🥚"],
  [/nasi|bubur|ketupat/i, "🍚"],
  [/mie|mi\b|bakmi|kwetiau|bihun|spaghetti|pasta/i, "🍜"],
  [/ikan|tongkol|tuna|lele|nila|kembung|udang|cumi|seafood|kerang/i, "🐟"],
  [/tahu|tempe|oncom/i, "🫘"],
  [/kentang/i, "🥔"],
  [/jagung/i, "🌽"],
  [/tomat/i, "🍅"],
  [/sup|sop\b|kuah|soto|rawon|gulai/i, "🍲"],
  [/sambal|pedas|rica|balado/i, "🌶️"],
  [/roti|sandwich|toast|pancake/i, "🍞"],
  [/pisang|buah|salad|yoghurt|yogurt/i, "🥗"],
  [/sayur|bayam|kangkung|sawi|brokoli|kol\b|wortel|buncis|labu/i, "🥬"],
];

function emojiResep(nama: string, bahanUtama = "") {
  const sumber = [bahanUtama, nama];
  for (const teks of sumber) {
    for (const [pola, emoji] of EMOJI) {
      if (pola.test(teks)) return emoji;
    }
  }
  return "🍽️";
}

export function KartuResepAI({ resep, nomor }: { resep: ResepAI; nomor: number }) {
  const { gizi } = resep;

  return (
    <article className="flex flex-col rounded-[26px] border border-garis bg-kertas p-5 shadow-kartu sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-kuning/45 text-[28px] ring-1 ring-kuning ring-inset"
        >
          {emojiResep(resep.nama, resep.bahan[0]?.nama)}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-biru/25 bg-biru/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-biru-tua">
          <IkonKilau className="h-3.5 w-3.5" />
          <span className="angka">#{nomor}</span> AI
        </span>
      </div>

      <h3 className="mt-4 line-clamp-2 min-h-[2.16em] text-[25px] leading-[1.08] text-biru-tua">
        {resep.nama}
      </h3>

      <div className="mt-3.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-tinta/45">
        <span className="inline-flex items-center gap-1.5">
          <IkonApi className="h-3.5 w-3.5 text-biru" />
          Per porsi
        </span>
        <span className="normal-case tracking-normal text-tinta/40">estimasi</span>
      </div>

      <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-2xl bg-kulkas/80 px-2 py-3 text-center">
        <div className="border-r border-garis/80">
          <p className="angka font-display text-[19px] font-bold leading-none text-biru-tua">
            {gizi.kalori}
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">kkal</p>
        </div>
        <div className="border-r border-garis/80">
          <p className="angka text-[14px] font-bold leading-none text-tinta">{gizi.protein} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">
            protein
          </p>
        </div>
        <div className="border-r border-garis/80">
          <p className="angka text-[14px] font-bold leading-none text-tinta">{gizi.karbo} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">
            karbo
          </p>
        </div>
        <div>
          <p className="angka text-[14px] font-bold leading-none text-tinta">{gizi.lemak} g</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-tinta/45">
            lemak
          </p>
        </div>
      </div>

      <div className="mt-4">
        <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
          Bahan
          <span className="angka font-medium normal-case tracking-normal text-tinta/35">
            {resep.bahan.length}
          </span>
        </h4>
        <ul className="mt-1.5">
          {resep.bahan.map((b, i) => (
            <li
              key={`${b.nama}-${i}`}
              className="flex items-baseline justify-between gap-3 border-b border-dashed border-garis/70 py-1.5 text-[12.5px] last:border-0"
            >
              <span className="flex items-center gap-2 text-tinta/85">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-kuning" />
                {b.nama}
              </span>
              <span className="shrink-0 text-right text-[11.5px] text-tinta/50">{b.jumlah}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <h4 className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta/45">
          Cara masak
        </h4>
        <ol className="mt-2 space-y-2">
          {resep.langkah.map((langkah, i) => (
            <li
              key={`${i}-${langkah.slice(0, 12)}`}
              className="flex gap-2.5 text-[12.5px] leading-relaxed text-tinta/75"
            >
              <span className="angka mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-biru/15 text-[10px] font-bold text-biru-tua">
                {i + 1}
              </span>
              <span>{langkah}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="mt-auto flex items-start gap-2 border-t border-dashed border-garis pt-3 text-[11px] leading-relaxed text-tinta/40">
        <IkonPiring className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Kalori dan gizi hanya estimasi, bisa beda tergantung takaran dan cara masak.
      </p>
    </article>
  );
}
