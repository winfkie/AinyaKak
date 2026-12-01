"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { IkonKamera, IkonPlus, IkonSilang, IkonUlang } from "@/components/icons";
import { kompresFoto } from "@/lib/kompres-foto";
import type { Jatah } from "@/lib/jatah-tipe";
import { cn } from "@/lib/utils";

type Tahap = "diam" | "kecil" | "kirim" | "ulas" | "gagal";

type Baris = { id: number; nama: string };

const PESAN_GAGAL = "Foto belum terbaca, coba foto lagi atau ketik bahannya.";
const PESAN_HABIS = "Jatah foto hari ini habis, reset pukul 00.00 WIB.";

/** Ambil objek jatah dari jawaban API, kalau bentuknya masuk akal. */
function bacaJatah(nilai: unknown): Jatah | null {
  if (!nilai || typeof nilai !== "object") return null;

  const isi = nilai as Record<string, unknown>;
  const terpakai = isi.terpakai;
  const batas = isi.batas;
  const sisa = isi.sisa;

  if (typeof terpakai !== "number" || typeof batas !== "number" || typeof sisa !== "number") {
    return null;
  }

  return { terpakai, batas, sisa, premium: isi.premium === true };
}

export function FotoKulkas({
  onPakai,
  maksBahan,
  sudahMasuk = false,
  jatahAwal = null,
}: {
  onPakai: (bahan: string[]) => void;
  maksBahan: number;
  sudahMasuk?: boolean;
  jatahAwal?: Jatah | null;
}) {
  const [tahap, setTahap] = useState<Tahap>("diam");
  const [pesan, setPesan] = useState<string | null>(null);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [ukuran, setUkuran] = useState<string | null>(null);
  const [baris, setBaris] = useState<Baris[]>([]);
  const [jatah, setJatah] = useState<Jatah | null>(jatahAwal);

  const kameraRef = useRef<HTMLInputElement>(null);
  const galeriRef = useRef<HTMLInputElement>(null);
  const barisRef = useRef(0);

  const sibuk = tahap === "kecil" || tahap === "kirim";
  const habis = Boolean(jatah && jatah.sisa <= 0);

  async function proses(file: File) {
    if (!file.type.startsWith("image/")) {
      setTahap("gagal");
      setPesan("File-nya bukan foto. Coba pilih foto lain ya.");
      return;
    }

    setPesan(null);
    setTahap("kecil");

    try {
      const hasil = await kompresFoto(file);
      setPratinjau(hasil.dataUrl);
      setUkuran(`${Math.round(hasil.byte / 1024)} KB`);
      setTahap("kirim");

      const res = await fetch("/api/foto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gambar: hasil.dataUrl }),
      });

      const data = (await res.json().catch(() => null)) as
        | { bahan?: unknown; pesan?: unknown; jatah?: unknown }
        | null;

      const jatahBaru = bacaJatah(data?.jatah);
      if (jatahBaru) setJatah(jatahBaru);

      // Jatah habis: panel sendiri yang menjelaskan + tombol Upgrade.
      if (res.status === 429) {
        setTahap("diam");
        setPesan(null);
        setPratinjau(null);
        setUkuran(null);
        return;
      }

      const daftar = Array.isArray(data?.bahan)
        ? data.bahan.filter((item): item is string => typeof item === "string" && item.trim() !== "")
        : [];

      if (daftar.length === 0) {
        setTahap("gagal");
        setPesan(
          typeof data?.pesan === "string" && data.pesan.trim() ? data.pesan : PESAN_GAGAL,
        );
        return;
      }

      setBaris(daftar.slice(0, maksBahan).map((nama) => ({ id: (barisRef.current += 1), nama })));
      setTahap("ulas");
    } catch {
      setTahap("gagal");
      setPesan(PESAN_GAGAL);
    }
  }

  function onPilih(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void proses(file);
  }

  function ubahNama(id: number, nama: string) {
    setBaris((prev) => prev.map((item) => (item.id === id ? { ...item, nama } : item)));
  }

  function hapus(id: number) {
    setBaris((prev) => prev.filter((item) => item.id !== id));
  }

  function tambah() {
    setBaris((prev) => [...prev, { id: (barisRef.current += 1), nama: "" }]);
  }

  function pakai() {
    const bersih = baris
      .map((item) => item.nama.trim().toLowerCase())
      .filter((nama) => nama !== "");

    if (bersih.length === 0) {
      setPesan("Isi dulu minimal satu bahan, atau ketik manual di kolom bahan.");
      return;
    }

    onPakai(Array.from(new Set(bersih)));
    setTahap("diam");
    setBaris([]);
    setPratinjau(null);
    setUkuran(null);
    setPesan(null);
  }

  function ulangi() {
    setTahap("diam");
    setBaris([]);
    setPesan(null);
    setPratinjau(null);
    setUkuran(null);
  }

  if (!sudahMasuk) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-garis bg-kertas/60 p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-kuning/70 text-tinta">
            <IkonKamera className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold leading-tight text-tinta">Foto isi kulkas</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-tinta/55">
              Khusus yang sudah masuk. Ngetik bahan tetap bisa tanpa login.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link
            href="/masuk"
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-tinta bg-kuning px-3.5 py-2 text-[12.5px] font-bold text-tinta shadow-[0_3px_0_0_#232E38] transition hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_0_#232E38]"
          >
            <IkonKamera className="h-4 w-4" />
            Masuk buat pakai foto
          </Link>
          <Link
            href="/daftar"
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[12px] font-medium text-tinta/55 transition hover:text-tinta"
          >
            Daftar gratis
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-dashed border-garis bg-kertas/60 p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-kuning/70 text-tinta">
          <IkonKamera className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold leading-tight text-tinta">Foto isi kulkas</p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-tinta/55">
            AI kenali bahannya, kamu yang cek dan rapikan.
          </p>
        </div>
        {ukuran && (
          <span className="shrink-0 rounded-full bg-hijau/10 px-2 py-0.5 text-[10.5px] font-semibold text-hijau">
            {ukuran}
          </span>
        )}
      </div>

      {jatah && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px]">
          <span className={cn("font-semibold", habis ? "text-red-600" : "text-tinta/65")}>
            Sisa foto hari ini: {jatah.sisa} dari {jatah.batas}
          </span>
          {jatah.premium ? (
            <span className="rounded-full bg-hijau/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-hijau">
              Premium
            </span>
          ) : (
            !habis && (
              <Link
                href="/premium"
                className="font-semibold text-biru underline decoration-biru/30 underline-offset-2 transition hover:decoration-biru"
              >
                Upgrade
              </Link>
            )
          )}
        </div>
      )}

      <input
        ref={kameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onPilih}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <input
        ref={galeriRef}
        type="file"
        accept="image/*"
        onChange={onPilih}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {(tahap === "diam" || tahap === "gagal") && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => kameraRef.current?.click()}
            disabled={habis || sibuk}
            className="inline-flex items-center gap-1.5 rounded-xl border border-tinta/15 bg-white px-3 py-2 text-[12.5px] font-semibold text-tinta shadow-[0_2px_0_0_rgba(35,46,56,0.12)] transition hover:-translate-y-0.5 hover:border-tinta/30 active:translate-y-0 disabled:cursor-not-allowed disabled:border-tinta/10 disabled:bg-tinta/5 disabled:text-tinta/35 disabled:shadow-none disabled:hover:translate-y-0"
          >
            <IkonKamera className="h-4 w-4" />
            Ambil foto
          </button>
          <button
            type="button"
            onClick={() => galeriRef.current?.click()}
            disabled={habis || sibuk}
            className="inline-flex items-center gap-1.5 rounded-xl border border-tinta/10 bg-transparent px-3 py-2 text-[12.5px] font-medium text-tinta/70 transition hover:border-tinta/25 hover:text-tinta disabled:cursor-not-allowed disabled:border-tinta/10 disabled:text-tinta/30 disabled:hover:border-tinta/10 disabled:hover:text-tinta/30"
          >
            Dari galeri
          </button>
        </div>
      )}

      {habis && (
        <div className="mt-3 rounded-xl border border-tinta/15 bg-kuning/35 px-3 py-3">
          <p className="text-[12.5px] font-semibold leading-snug text-tinta">{PESAN_HABIS}</p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-tinta/60">
            Ngetik bahan tetap tanpa batas, kok.
          </p>
          <Link
            href="/premium"
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border-2 border-tinta bg-kuning px-3.5 py-2 text-[12.5px] font-bold text-tinta shadow-[0_3px_0_0_#232E38] transition hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_0_#232E38]"
          >
            Upgrade Premium
          </Link>
        </div>
      )}

      {sibuk && (
        <div className="mt-3 flex items-center gap-3" aria-live="polite">
          {pratinjau && (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau data URL lokal, bukan aset situs
            <img
              src={pratinjau}
              alt="Pratinjau foto kulkas"
              className="h-14 w-14 rounded-xl border border-garis object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[12.5px] font-semibold text-tinta">
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-tinta/20 border-t-tinta"
              />
              {tahap === "kecil" ? "Lagi kecilin fotonya…" : "Lagi lihat isi kulkasmu…"}
            </p>
            <p className="mt-0.5 text-[11px] text-tinta/50">
              {tahap === "kecil" ? "Bentar, biar kuotamu aman." : "Biasanya 5-20 detik."}
            </p>
          </div>
        </div>
      )}

      {tahap === "gagal" && pesan && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[12px] font-medium leading-snug text-red-700"
        >
          {pesan}
        </p>
      )}

      {tahap === "ulas" && (
        <div className="mt-3">
          <div className="flex items-center gap-3">
            {pratinjau && (
              // eslint-disable-next-line @next/next/no-img-element -- pratinjau data URL lokal, bukan aset situs
              <img
                src={pratinjau}
                alt="Foto kulkas yang tadi dikirim"
                className="h-12 w-12 rounded-xl border border-garis object-cover"
              />
            )}
            <p className="text-[11.5px] leading-snug text-tinta/60">
              Cek dulu ya. Hapus yang salah, tambah yang kelewat, atau ubah namanya.
            </p>
          </div>

          <ul className="mt-3 space-y-2">
            {baris.map((item, indeks) => (
              <li key={item.id} className="flex items-center gap-2">
                <input
                  value={item.nama}
                  onChange={(e) => ubahNama(item.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                  aria-label={`Bahan ${indeks + 1}`}
                  placeholder="Nama bahan"
                  className="min-w-0 flex-1 rounded-xl border border-garis bg-white px-3 py-2 text-[13px] text-tinta outline-none transition placeholder:text-tinta/35 focus:border-biru focus:ring-2 focus:ring-biru/20"
                />
                <button
                  type="button"
                  onClick={() => hapus(item.id)}
                  aria-label={`Hapus ${item.nama || "bahan kosong"}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-garis bg-white text-tinta/50 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <IkonSilang className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>

          {baris.length === 0 && (
            <p className="mt-3 rounded-xl bg-kuning/40 px-3 py-2 text-[12px] text-tinta/70">
              Semua bahan dihapus. Tambah lagi atau ketik manual di kolom bahan.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={tambah}
              disabled={baris.length >= maksBahan}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-tinta/25 px-2.5 py-1.5 text-[12px] font-medium text-tinta/70 transition hover:border-tinta/45 hover:text-tinta disabled:opacity-40"
            >
              <IkonPlus className="h-3.5 w-3.5" />
              Tambah bahan
            </button>
            <span className="text-[11px] text-tinta/40">
              {baris.length}/{maksBahan}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={pakai}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border-2 border-tinta bg-kuning px-3.5 py-2 text-[12.5px] font-bold text-tinta shadow-[0_3px_0_0_#232E38] transition hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_1px_0_0_#232E38]",
              )}
            >
              Pakai bahan ini
            </button>
            <button
              type="button"
              onClick={ulangi}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[12px] font-medium text-tinta/55 transition hover:text-tinta"
            >
              <IkonUlang className="h-3.5 w-3.5" />
              Foto lagi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
