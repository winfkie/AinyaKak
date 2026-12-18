"use client";

import Link from "next/link";
import { useState } from "react";
import { PRICE_SESSION, PRICE_SPRINT } from "@/lib/types";
import { IconArrowRight, IconCheck } from "./icons";
import { UpgradeModal } from "./UpgradeModal";

type Choice = "session" | "sprint";

const PACKAGES: {
  name: string;
  price: string;
  note: string;
  items: string[];
  cta: string;
  choice?: Choice;
  featured: boolean;
}[] = [
  {
    name: "Gratis",
    price: "Rp0",
    note: "Percobaan awal terbatas, tanpa kartu.",
    items: [
      "Percobaan terbatas: 1× skor ringkas esai",
      "2 pertanyaan wawancara awal",
      "Riwayat tersimpan di akun",
    ],
    cta: "Mulai gratis",
    featured: false,
  },
  {
    name: "Unlock Sesi",
    price: `Rp${PRICE_SESSION.toLocaleString("id-ID")}`,
    note: "Sekali bayar per sesi.",
    items: [
      "Analisis detail per paragraf",
      "Draf rewrite siap pakai",
      "7 pertanyaan + laporan penilaian",
      "Akses permanen untuk sesi itu",
    ],
    cta: "Buka sesi",
    choice: "session",
    featured: false,
  },
  {
    name: "Paket Sprint",
    price: `Rp${PRICE_SPRINT.toLocaleString("id-ID")}`,
    note: "30 hari, paling hemat.",
    items: [
      "10× evaluasi esai lengkap + rewrite",
      "6× sesi wawancara penuh",
      "Semua jenis beasiswa",
      "Buka sesi aktif sekarang juga",
    ],
    cta: "Ambil paket",
    choice: "sprint",
    featured: true,
  },
];

export function PackageGrid() {
  const [intent, setIntent] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);

  function choose(choice: Choice) {
    setIntent(choice);
    setOpen(true);
  }

  return (
    <>
      <div className="mt-7 grid gap-4 md:grid-cols-3">
        {PACKAGES.map((pack) => (
          <article
            key={pack.name}
            className={`card-hover relative flex h-full flex-col rounded-2xl border bg-white p-5 ${
              pack.featured ? "border-cobalt shadow-lift ring-1 ring-cobalt/25" : "border-line shadow-card"
            }`}
          >
            {pack.featured ? (
              <span className="absolute -top-2.5 left-5 rounded-full bg-cobalt px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white">
                Paling hemat
              </span>
            ) : null}
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{pack.name}</p>
            <p className="mt-2 font-serif text-[28px] font-semibold tracking-tight text-carbon">{pack.price}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">{pack.note}</p>
            <ul className="mt-4 flex-1 space-y-2 text-[12.5px] text-zinc-600">
              {pack.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-5">
              {pack.choice ? (
                <button
                  type="button"
                  onClick={() => choose(pack.choice as Choice)}
                  className={`w-full ${pack.featured ? "btn-primary" : "btn-ghost"}`}
                >
                  {pack.cta} <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <Link href="/esai" className="btn-ghost w-full">
                  {pack.cta} <IconArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>

      <UpgradeModal
        open={open}
        kind="essay"
        intent={intent ?? undefined}
        onClose={() => setOpen(false)}
        onPaid={() => {
          window.location.href = "/akun";
        }}
      />
    </>
  );
}
