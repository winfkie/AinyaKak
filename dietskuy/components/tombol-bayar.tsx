"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const PESAN_GAGAL = "Belum bisa lanjut ke pembayaran. Coba lagi ya.";

type Balasan = { url?: string; pesan?: string; masuk?: boolean };

export function TombolBayar() {
  const router = useRouter();
  const [memuat, setMemuat] = useState(false);
  const [pesan, setPesan] = useState("");

  async function bayar() {
    if (memuat) return;

    setMemuat(true);
    setPesan("");

    try {
      const respons = await fetch("/api/checkout", { method: "POST" });
      const isi = (await respons.json().catch(() => null)) as Balasan | null;

      if (respons.status === 401) {
        router.push("/masuk");
        return;
      }

      if (!respons.ok || !isi?.url) {
        setPesan(isi?.pesan?.trim() || PESAN_GAGAL);
        setMemuat(false);
        return;
      }

      // Link bayar ada di domain provider — pakai location, bukan router.
      window.location.assign(isi.url);
    } catch {
      setPesan(PESAN_GAGAL);
      setMemuat(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={bayar}
        disabled={memuat}
        aria-busy={memuat}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-tinta bg-kuning px-5 py-3.5 text-[15px] font-bold text-tinta shadow-[0_3px_0_0_#232e38] transition active:translate-y-[2px] active:shadow-none disabled:cursor-progress disabled:opacity-60"
      >
        {memuat ? "Menyiapkan pembayaran…" : "Bayar Rp29.000"}
      </button>
      <p
        role="status"
        aria-live="polite"
        className={`mt-2 text-center text-[11.5px] leading-snug ${
          pesan ? "font-semibold text-biru-tua" : "text-tinta/45"
        }`}
      >
        {pesan || "Bayar lewat QRIS. Premium aktif otomatis setelah pembayaran masuk."}
      </p>
    </>
  );
}
