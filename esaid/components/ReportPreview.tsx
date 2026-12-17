"use client";

import { useState } from "react";
import { IconChevronDown, IconLock } from "./icons";
import { Meter, ScoreRing } from "./ui";

const BARS: { label: string; score: number; note: string; suggestion: string }[] = [
  {
    label: "Struktur & alur",
    score: 84,
    note: "Alur jawaban sudah runtut: konteks, persoalan, lalu rencana studi.",
    suggestion: "Pertajam transisi antar paragraf dengan satu kalimat penghubung.",
  },
  {
    label: "Kedalaman argumen",
    score: 78,
    note: "Alasan memilih program masih umum dan belum diuji dengan data.",
    suggestion: "Sertakan satu angka capaian atau temuan lapangan sebagai bukti.",
  },
  {
    label: "Relevansi beasiswa",
    score: 88,
    note: "Tujuan studi selaras dengan prioritas beasiswa dan kebutuhan daerah.",
    suggestion: "Sebut nama program dan mitra yang relevan secara eksplisit.",
  },
  {
    label: "Gaya & kejelasan",
    score: 81,
    note: "Kalimat aktif mendominasi; beberapa kalimat masih terlalu panjang.",
    suggestion: "Pecah kalimat di atas 30 kata agar klaim utama lebih mudah dibaca.",
  },
];

/** Kartu contoh laporan penilaian di Beranda: dimensi, catatan paragraf, dan draf rewrite interaktif. */
export function ReportPreview() {
  const [activeDim, setActiveDim] = useState<string | null>("Kedalaman argumen");
  const [noteOpen, setNoteOpen] = useState(false);
  const [rewriteOpen, setRewriteOpen] = useState(false);

  const selected = BARS.find((bar) => bar.label === activeDim) ?? null;

  return (
    <div className="card relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Laporan penilaian</p>
          <p className="mt-1 font-serif text-[17px] font-semibold text-carbon">Motivation Letter · LPDP</p>
          <p className="mt-0.5 text-[11.5px] text-zinc-400">Seleksi 2026</p>
        </div>
        <ScoreRing score={82} size={104} />
      </div>

      <div className="mt-4 space-y-2.5">
        {BARS.map((bar) => {
          const active = activeDim === bar.label;
          return (
            <button
              key={bar.label}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveDim(active ? null : bar.label)}
              className={`-mx-1.5 block w-[calc(100%+0.75rem)] rounded-lg px-1.5 py-1 text-left transition ${
                active ? "bg-emerald-soft ring-1 ring-inset ring-emerald/20" : "hover:bg-canvas"
              }`}
            >
              <div className="flex items-center justify-between text-[11.5px]">
                <span className={`font-medium ${active ? "text-emerald-deep" : "text-zinc-600"}`}>{bar.label}</span>
                <span className="tnum font-semibold text-carbon">{bar.score}</span>
              </div>
              <div className="mt-1">
                <Meter value={bar.score} tone={bar.score >= 80 ? "emerald" : "navy"} />
              </div>
            </button>
          );
        })}
      </div>

      {selected ? (
        <div className="mt-3 rounded-xl border border-emerald/15 bg-emerald-soft p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-deep">
            {selected.label} · {selected.score}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-zinc-600">{selected.note}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-emerald-700">
            <span className="font-semibold">Saran:</span> {selected.suggestion}
          </p>
        </div>
      ) : null}

      <div className="mt-4 rounded-xl border border-line bg-canvas p-3">
        <button
          type="button"
          aria-expanded={noteOpen}
          onClick={() => setNoteOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
            Catatan paragraf 3
          </span>
          <IconChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition ${noteOpen ? "rotate-180" : ""}`}
          />
        </button>
        <p className="mt-1 text-[12px] leading-relaxed text-zinc-600">
          Klaim dampak belum didukung angka. Tambahkan capaian terukur agar argumen lebih kuat.
        </p>
        {noteOpen ? (
          <p className="mt-1.5 border-t border-line pt-1.5 text-[12px] leading-relaxed text-emerald-700">
            <span className="font-semibold">Saran:</span> Tulis satu kalimat bukti, misalnya jumlah penerima
            manfaat atau persentase penurunan kasus, lalu hubungkan ke rencana studi.
          </p>
        ) : null}
      </div>

      <div className="mt-3 rounded-xl border border-line bg-white px-3 py-2">
        <button
          type="button"
          aria-expanded={rewriteOpen}
          onClick={() => setRewriteOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-500">
            <IconLock className="h-3.5 w-3.5 text-emerald-700" /> Draf rewrite
          </span>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-emerald-700">
            Terkunci
            <IconChevronDown
              className={`h-3.5 w-3.5 text-zinc-400 transition ${rewriteOpen ? "rotate-180" : ""}`}
            />
          </span>
        </button>
        {rewriteOpen ? (
          <div className="mt-2 border-t border-line pt-2">
            <div aria-hidden className="space-y-1.5 blur-[3px] select-none">
              <p className="text-[12px] leading-relaxed text-zinc-500">
                Sejak 2022 saya mendampingi 48 keluarga penerima bantuan pangan di Kecamatan Sukamaju dan mencatat
                penurunan kasus stunting sebesar 12 persen.
              </p>
              <p className="text-[12px] leading-relaxed text-zinc-500">
                Data lapangan itu menjadi dasar rencana studi magister kebijakan publik untuk merancang skema
                intervensi berbasis bukti.
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Draf rewrite lengkap terbuka setelah kamu membuka akses sesi ini.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
