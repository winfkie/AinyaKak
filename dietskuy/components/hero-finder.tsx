"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import {
  IkonCentang,
  IkonDumbbell,
  IkonInfo,
  IkonKilau,
  IkonMangkuk,
  IkonPanah,
  IkonPanahBawah,
  IkonPorsi,
  IkonPlus,
  IkonSilang,
  IkonUlang,
} from "@/components/icons";
import { FotoKulkas } from "@/components/foto-kulkas";
import type { Jatah } from "@/lib/jatah-tipe";
import { KartuResep } from "@/components/kartu-resep";
import { KartuResepAI } from "@/components/kartu-resep-ai";
import { PROFIL, profilById } from "@/lib/profil";
import {
  PILIHAN_CEPAT,
  cariRekomendasi,
  deteksiBahan,
  infoBahan,
  kenaliBahan,
  ringkasBahan,
} from "@/lib/rekomendasi";
import type { Hasil, ProfilId, ResepAI } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAKS_BAHAN = 12;

function IkonProfil({ id, className }: { id: ProfilId; className?: string }) {
  if (id === "ibu-rumah-tangga") return <IkonPorsi className={className} />;
  if (id === "diet-kebugaran") return <IkonDumbbell className={className} />;
  return <IkonMangkuk className={className} />;
}

/** Gabungkan chip yang sudah ada dengan ketikan bebas (bisa dipisah koma). */
function gabungBahan(base: string[], teks: string): { daftar: string[]; dipotong: boolean } {
  const daftar = [...base];
  const potongan = teks
    .split(/[,;\n]/)
    .map((t) => t.replace(/\s+/g, " ").trim().slice(0, 40))
    .filter(Boolean);

  let dipotong = false;
  for (const item of potongan) {
    if (daftar.length >= MAKS_BAHAN) {
      dipotong = true;
      break;
    }
    if (daftar.some((b) => b.toLowerCase() === item.toLowerCase())) continue;
    daftar.push(item);
  }

  return { daftar, dipotong };
}

export function HeroFinder({
  sudahMasuk = false,
  jatahFoto = null,
}: {
  sudahMasuk?: boolean;
  jatahFoto?: Jatah | null;
}) {
  const [bahan, setBahan] = useState<string[]>([]);
  const [ketikan, setKetikan] = useState("");
  const [profil, setProfil] = useState<ProfilId | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [goyang, setGoyang] = useState(false);
  const [status, setStatus] = useState<"diam" | "memuat" | "siap" | "gagal">("diam");
  const [resepAI, setResepAI] = useState<ResepAI[] | null>(null);
  const [permintaan, setPermintaan] = useState<{ bahan: string[]; profil: ProfilId } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasilRef = useRef<HTMLDivElement>(null);
  const urutanRef = useRef(0);

  const sudahPunya = deteksiBahan(bahan);
  const saran = PILIHAN_CEPAT.map((id) => infoBahan(id)).filter(
    (item): item is NonNullable<ReturnType<typeof infoBahan>> =>
      item !== undefined && !sudahPunya.has(item.id),
  );

  // Cadangan tanpa AI, hanya dipakai kalau permintaan ke AI gagal.
  const cadangan = useMemo<Hasil[]>(
    () => (permintaan ? cariRekomendasi(permintaan.bahan, permintaan.profil, 3) : []),
    [permintaan],
  );
  const punyaCadangan = useMemo(
    () => (permintaan ? deteksiBahan(permintaan.bahan) : new Set<string>()),
    [permintaan],
  );

  useEffect(() => {
    if (status === "diam") return;
    const timer = window.setTimeout(() => {
      const el = hasilRef.current;
      if (!el) return;
      const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: kurangiGerak ? "auto" : "smooth", block: "start" });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [status]);

  function tambahBahan(teks: string) {
    if (!teks.trim()) return;
    const { daftar, dipotong } = gabungBahan(bahan, teks);
    setBahan(daftar);
    setKetikan("");
    setPesan(
      dipotong ? `Maksimal ${MAKS_BAHAN} bahan ya, biar rekomendasinya tetap fokus.` : null,
    );
  }

  function pakaiDariFoto(daftarFoto: string[]) {
    let hasil = bahan;
    let dipotong = false;

    for (const nama of daftarFoto) {
      const gabung = gabungBahan(hasil, nama);
      hasil = gabung.daftar;
      dipotong = dipotong || gabung.dipotong;
    }

    setBahan(hasil);
    setPesan(dipotong ? `Maksimal ${MAKS_BAHAN} bahan ya, biar rekomendasinya tetap fokus.` : null);
    inputRef.current?.focus({ preventScroll: true });
  }

  function hapusBahan(target: string) {
    setBahan((prev) => prev.filter((b) => b !== target));
    setPesan(null);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      tambahBahan(ketikan);
      return;
    }
    if (e.key === "Backspace" && ketikan === "" && bahan.length > 0) {
      setBahan((prev) => prev.slice(0, -1));
    }
  }

  async function mintaResep(daftar: string[], profilAktif: ProfilId) {
    const urutan = urutanRef.current + 1;
    urutanRef.current = urutan;

    setPermintaan({ bahan: daftar, profil: profilAktif });
    setResepAI(null);
    setStatus("memuat");

    try {
      const res = await fetch("/api/resep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bahan: daftar, profil: profilAktif }),
      });

      if (!res.ok) throw new Error("permintaan gagal");

      const data: unknown = await res.json();
      const daftarResep = (data as { resep?: unknown } | null)?.resep;

      if (!Array.isArray(daftarResep) || daftarResep.length === 0) {
        throw new Error("jawaban kosong");
      }

      if (urutan !== urutanRef.current) return;
      setResepAI(daftarResep as ResepAI[]);
      setStatus("siap");
    } catch {
      if (urutan !== urutanRef.current) return;
      setStatus("gagal");
    }
  }

  function cari(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const { daftar } = gabungBahan(bahan, ketikan);
    if (daftar.length !== bahan.length) {
      setBahan(daftar);
      setKetikan("");
    }

    if (daftar.length === 0) {
      setPesan("Isi dulu minimal satu bahan yang ada di kulkas.");
      setGoyang(true);
      window.setTimeout(() => setGoyang(false), 450);
      inputRef.current?.focus();
      return;
    }

    if (!profil) {
      setPesan("Pilih satu profil dulu, biar resepnya pas sama kebutuhanmu.");
      return;
    }

    setPesan(null);
    void mintaResep(daftar, profil);
  }

  function coba() {
    if (!permintaan) return;
    void mintaResep(permintaan.bahan, permintaan.profil);
  }

  function ubahBahan() {
    const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("cari")?.scrollIntoView({
      behavior: kurangiGerak ? "auto" : "smooth",
      block: "start",
    });
    window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 450);
  }

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -right-32 -top-40 h-[520px] w-[520px] rounded-full bg-kuning/40 blur-3xl" />
          <div className="absolute -left-40 top-[45%] h-[360px] w-[360px] rounded-full bg-biru/20 blur-3xl" />
          <div className="pola-titik absolute right-8 top-8 hidden h-44 w-44 opacity-25 [mask-image:radial-gradient(circle_at_top_right,black,transparent_72%)] lg:block" />
        </div>

        <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 pb-14 pt-9 sm:px-8 sm:pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:items-stretch lg:gap-14 lg:pb-20 lg:pt-16">
          <div className="flex flex-col lg:pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-biru/30 bg-kertas/70 px-3 py-1.5 text-[12px] font-medium text-biru-tua">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hijau opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-hijau" />
                </span>
                Beta publik · gratis
              </span>
              <span className="inline-flex -rotate-2 items-center gap-1.5 rounded-lg bg-kuning px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-tinta">
                <IkonKilau className="h-3.5 w-3.5" />
                no ribet
              </span>
            </div>

            <h1 className="mt-6 text-[clamp(2.65rem,6.6vw,4.4rem)] font-semibold leading-[0.94] text-biru-tua">
              Kulkas penuh,
              <br />
              ide{" "}
              <span className="relative isolate inline-block">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 20"
                  preserveAspectRatio="none"
                  className="absolute inset-x-0 bottom-0.5 -z-10 h-[0.28em] w-full text-kuning"
                >
                  <path
                    d="M4 13C54 5 168 4 236 10"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="11"
                  />
                </svg>
                kosong?
              </span>
            </h1>

            <p className="mt-6 max-w-[47ch] text-[15.5px] leading-relaxed text-tinta/70 sm:text-[16.5px]">
              Tulis bahan yang masih tersisa di kulkas. dietskuy pilihin{" "}
              <strong className="font-semibold text-tinta">3 resep</strong> yang paling mungkin
              kamu masak hari ini — lengkap dengan bahan, langkah, kalori, dan nutrisinya.
            </p>

            <ul className="mt-7 hidden space-y-2.5 sm:block">
              {[
                "3 resep, bukan 30 pilihan",
                "Kalori dan nutrisi dihitung per porsi",
                "Bahan yang belum ada ikut ditandai",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-[13.5px] text-tinta/75">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-kuning text-tinta">
                    <IkonCentang className="h-3 w-3" strokeWidth={2.6} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <p className="mt-8 hidden max-w-[42ch] border-l-2 border-kuning pl-3 text-[12.5px] leading-relaxed text-tinta/50 sm:block">
              Dikurasi buat anak kos, dapur keluarga, dan yang lagi jaga asupan. Tanpa akun, tanpa
              drama.
            </p>

            <div className="mt-auto hidden pt-8 lg:block">
              <div className="relative max-w-[24rem]">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-1.5 translate-y-1.5 rotate-1 rounded-2xl border border-dashed border-biru/35"
                />
                <div className="relative -rotate-1 rounded-2xl border border-garis bg-kertas p-3.5 shadow-kartu">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kuning/50 text-[20px] ring-1 ring-kuning ring-inset"
                    >
                      🍳
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-biru-tua/50">
                        Contoh hasil
                      </p>
                      <p className="truncate text-[13.5px] font-semibold text-biru-tua">
                        Nasi Goreng Telur Kampung
                      </p>
                    </div>
                    <span className="angka shrink-0 rounded-full bg-hijau/10 px-2 py-0.5 text-[10.5px] font-bold text-hijau">
                      2/2
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10.5px] font-medium text-tinta/55">
                    <span className="rounded-full bg-kulkas px-2 py-0.5">15 menit</span>
                    <span className="rounded-full bg-kulkas px-2 py-0.5">420 kkal</span>
                    <span className="rounded-full bg-kulkas px-2 py-0.5">Gampang</span>
                    <span className="rounded-full bg-kulkas px-2 py-0.5">1 porsi</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <form
            id="cari"
            onSubmit={cari}
            className="scroll-mt-24 rounded-[30px] border border-garis bg-kertas p-5 shadow-kartu sm:p-7"
            noValidate
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-biru-tua/55">
                Kulkas check
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-kuning-muda px-2.5 py-1 text-[11px] font-semibold text-biru-tua">
                <IkonKilau className="h-3.5 w-3.5" />
                tanpa akun
              </span>
            </div>

            <h2 className="mt-3 text-[26px] leading-[1.1] text-biru-tua sm:text-[29px]">
              Apa aja yang masih ada?
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-tinta/55">
              Tulis 2-5 bahan. Makin spesifik, makin akurat rekomendasinya.
            </p>

            <div className="mt-5">
              <div className="flex items-baseline justify-between">
                <label htmlFor="bahan" className="text-[12px] font-semibold text-tinta/75">
                  Bahan di kulkas
                </label>
                <span className="angka text-[11px] text-tinta/40">
                  {bahan.length}/{MAKS_BAHAN}
                </span>
              </div>

              <div
                className={cn(
                  "mt-2 flex items-center gap-2 rounded-2xl border-2 bg-white p-1.5 pl-3 transition-colors",
                  pesan && bahan.length === 0 ? "border-red-300" : "border-garis focus-within:border-biru",
                  goyang && "animate-goyang",
                )}
              >
                <IkonMangkuk className="h-5 w-5 shrink-0 text-biru" />
                <input
                  ref={inputRef}
                  id="bahan"
                  name="bahan"
                  value={ketikan}
                  onChange={(e) => setKetikan(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="contoh: telur, nasi, sawi"
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={80}
                  aria-describedby="bahan-bantuan"
                  className="h-11 w-full min-w-0 bg-transparent text-[16px] text-tinta outline-none placeholder:text-tinta/35"
                />
                <button
                  type="button"
                  onClick={() => tambahBahan(ketikan)}
                  disabled={!ketikan.trim()}
                  aria-label="Tambah bahan ke daftar"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-kuning text-tinta transition hover:bg-kuning/80 active:scale-95 disabled:opacity-30"
                >
                  <IkonPlus className="h-5 w-5" strokeWidth={2.2} />
                </button>
              </div>

              <p id="bahan-bantuan" className="mt-1.5 text-[11px] text-tinta/40">
                Tekan Enter atau koma untuk menambah. Ketik &quot;sayur&quot; kalau sayurnya campur.
              </p>

              {bahan.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Bahan yang sudah ditambahkan">
                  {bahan.map((b) => {
                    const info = kenaliBahan(b);
                    return (
                      <li key={b}>
                        <button
                          type="button"
                          onClick={() => hapusBahan(b)}
                          className="group inline-flex items-center gap-1.5 rounded-full border border-biru/25 bg-biru/10 py-1.5 pl-2.5 pr-2 text-[13px] font-medium text-biru-tua transition hover:border-biru/50 hover:bg-biru/15"
                        >
                          {info && (
                            <span aria-hidden="true" className="text-[12px]">
                              {info.emoji}
                            </span>
                          )}
                          <span className="max-w-[16ch] truncate">{b}</span>
                          <IkonSilang className="h-3.5 w-3.5 opacity-40 transition group-hover:opacity-100" />
                          <span className="sr-only">Hapus {b}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {saran.length > 0 && (
                <div className="mt-3.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-tinta/35">
                    Sering ada di kulkas
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {saran.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => tambahBahan(item.label)}
                        className="inline-flex items-center gap-1 rounded-full border border-garis bg-white px-2.5 py-1 text-[12px] text-tinta/60 transition hover:border-biru hover:text-biru-tua"
                      >
                        <span aria-hidden="true" className="text-[11px]">
                          {item.emoji}
                        </span>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <fieldset className="mt-6">
              <legend className="text-[12px] font-semibold text-tinta/75">
                Kamu masak untuk siapa?
              </legend>
              <div className="mt-2.5 space-y-2.5">
                {PROFIL.map((p) => {
                  const aktif = profil === p.id;
                  return (
                    <label
                      key={p.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-biru-tua",
                        aktif
                          ? "border-biru bg-kuning/25 shadow-[0_3px_0_0_rgba(130,159,185,0.35)]"
                          : "border-garis bg-white hover:border-biru/45",
                      )}
                    >
                      <input
                        type="radio"
                        name="profil"
                        value={p.id}
                        checked={aktif}
                        onChange={() => {
                          setProfil(p.id);
                          setPesan(null);
                        }}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "grid h-10 w-10 shrink-0 place-items-center rounded-xl transition",
                          aktif ? "bg-kuning text-tinta" : "bg-kulkas text-biru-tua",
                        )}
                      >
                        <IkonProfil id={p.id} className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold leading-tight text-tinta">
                          {p.nama}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] leading-snug text-tinta/50">
                          {p.deskripsi}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition",
                          aktif
                            ? "border-biru-tua bg-biru-tua text-white"
                            : "border-garis text-transparent",
                        )}
                      >
                        <IkonCentang className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {pesan && (
              <p
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                <IkonInfo className="mt-0.5 h-4 w-4 shrink-0" />
                {pesan}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "memuat"}
              className="group mt-5 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-tinta bg-kuning px-5 py-4 text-left shadow-cta transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_0_#232E38] active:translate-y-[3px] active:shadow-[0_2px_0_0_#232E38] disabled:cursor-progress disabled:opacity-80 disabled:hover:translate-y-0 disabled:hover:shadow-cta"
            >
              <span>
                <span className="block text-[17px] font-bold leading-tight text-tinta">
                  {status === "memuat" ? "Lagi nyusun resep…" : "Cari 3 resep buatku"}
                </span>
                <span className="mt-0.5 block text-[11.5px] font-medium text-tinta/55">
                  {status === "memuat"
                    ? "Biasanya 10-30 detik, sabar ya"
                    : "Gratis · ngetik bahan tanpa daftar · disusun AI"}
                </span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tinta text-kuning transition group-hover:translate-x-0.5">
                {status === "memuat" ? (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-kuning/30 border-t-kuning"
                  />
                ) : (
                  <IkonPanah className="h-5 w-5" />
                )}
              </span>
            </button>

            <FotoKulkas
              onPakai={pakaiDariFoto}
              maksBahan={MAKS_BAHAN}
              sudahMasuk={sudahMasuk}
              jatahAwal={jatahFoto}
            />
          </form>
        </div>
      </section>

      <div ref={hasilRef} className="scroll-mt-20">
        {status === "memuat" && (
          <section
            aria-labelledby="judul-hasil"
            aria-busy="true"
            className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:pb-24"
          >
            <div className="border-t border-dashed border-garis pt-10">
              <p className="inline-flex items-center gap-2 rounded-full bg-kuning px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-tinta">
                <span className="h-2 w-2 animate-pulse rounded-full bg-tinta/70" />
                Lagi masak ide
              </p>
              <h2
                id="judul-hasil"
                className="mt-3 max-w-[26ch] text-[30px] leading-[1.02] text-biru-tua sm:text-[40px]"
              >
                Nyusun 3 resep dari bahanmu
              </h2>
              <p className="mt-2 text-[13px] text-tinta/55">
                Dari {ringkasBahan(permintaan?.bahan ?? bahan)} · profil{" "}
                {permintaan ? profilById(permintaan.profil).nama : "-"}
              </p>

              <div aria-live="polite" className="sr-only">
                Sedang menyusun 3 rekomendasi resep.
              </div>

              <div className="mt-7 grid gap-4 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="rounded-[26px] border border-garis bg-kertas p-5 shadow-kartu sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="h-14 w-14 animate-pulse rounded-2xl bg-kuning/35" />
                      <div className="h-6 w-20 animate-pulse rounded-full bg-kulkas" />
                    </div>
                    <div className="mt-4 h-6 w-4/5 animate-pulse rounded-lg bg-kulkas" />
                    <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-kulkas/70" />
                    <div className="mt-5 h-[68px] animate-pulse rounded-2xl bg-kulkas/80" />
                    <div className="mt-4 space-y-2">
                      {[0, 1, 2, 3].map((j) => (
                        <div
                          key={j}
                          className="h-3 animate-pulse rounded bg-kulkas/70"
                          style={{ width: `${88 - j * 8}%` }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-5 flex items-center gap-2 text-[11.5px] text-tinta/40">
                <IkonInfo className="h-4 w-4 shrink-0" />
                AI biasanya butuh 10-30 detik. Kalau jawabannya macet, kami coba ulang otomatis.
              </p>
            </div>
          </section>
        )}

        {status === "siap" && resepAI && (
          <section
            aria-labelledby="judul-hasil"
            className="mx-auto max-w-6xl animate-muncul px-5 pb-16 sm:px-8 lg:pb-24"
          >
            <div className="border-t border-dashed border-garis pt-10">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full bg-kuning px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-tinta">
                    <IkonKilau className="h-3.5 w-3.5" />
                    Disusun AI
                  </p>
                  <h2
                    id="judul-hasil"
                    className="mt-3 max-w-[24ch] text-[30px] leading-[1.02] text-biru-tua sm:text-[40px]"
                  >
                    3 resep buat kulkasmu
                  </h2>
                  <p className="mt-2 text-[13px] text-tinta/55">
                    Dari {ringkasBahan(permintaan?.bahan ?? bahan)} · profil{" "}
                    {profil ? profilById(profil).nama : "-"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={ubahBahan}
                  className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-biru/40 bg-kertas px-4 py-2.5 text-[12.5px] font-semibold text-biru-tua transition hover:border-biru hover:bg-biru/5 sm:self-auto"
                >
                  <IkonMangkuk className="h-4 w-4" />
                  Ubah bahan
                </button>
              </div>

              <div aria-live="polite" className="sr-only">
                {resepAI.length} rekomendasi resep dari AI sudah siap.
              </div>

              <div className="mt-7 grid gap-4 lg:grid-cols-3 lg:items-start">
                {resepAI.map((item, i) => (
                  <KartuResepAI key={`${item.nama}-${i}`} resep={item} nomor={i + 1} />
                ))}
              </div>

              <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-kuning/70 bg-kuning-muda/60 p-4">
                <IkonInfo className="mt-0.5 h-4 w-4 shrink-0 text-biru-tua" />
                <p className="text-[12px] leading-relaxed text-tinta/70">
                  <strong className="font-semibold text-tinta">
                    Kalori dan nutrisi di atas hanya estimasi.
                  </strong>{" "}
                  Angkanya bisa berbeda tergantung merek bahan, ukuran porsi, dan cara masak. Bukan
                  pengganti saran ahli gizi.
                </p>
              </div>
            </div>
          </section>
        )}

        {status === "gagal" && (
          <section
            aria-labelledby="judul-hasil"
            className="mx-auto max-w-6xl animate-muncul px-5 pb-16 sm:px-8 lg:pb-24"
          >
            <div className="border-t border-dashed border-garis pt-10">
              <div
                role="alert"
                className="mx-auto max-w-2xl rounded-[26px] border-2 border-dashed border-biru/40 bg-kertas p-6 text-center shadow-kartu sm:p-9"
              >
                <span
                  aria-hidden="true"
                  className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-kuning/50 text-[26px] ring-1 ring-kuning ring-inset"
                >
                  🍳
                </span>
                <h2
                  id="judul-hasil"
                  className="mt-4 text-[26px] leading-tight text-biru-tua sm:text-[30px]"
                >
                  Dapurnya lagi rewel
                </h2>
                <p className="mx-auto mt-2 max-w-[40ch] text-[13.5px] leading-relaxed text-tinta/65">
                  Resepnya belum berhasil disusun. Coba lagi — biasanya percobaan berikutnya
                  langsung jadi.
                </p>
                <button
                  type="button"
                  onClick={coba}
                  className="mx-auto mt-5 inline-flex items-center gap-2 rounded-2xl border-2 border-tinta bg-kuning px-6 py-3.5 text-[15px] font-bold text-tinta shadow-cta transition hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-[0_3px_0_0_#232E38]"
                >
                  <IkonUlang className="h-4 w-4" />
                  Coba lagi
                </button>
              </div>

              {cadangan.length > 0 && (
                <details className="mx-auto mt-6 max-w-3xl rounded-2xl border border-garis bg-kertas/70 p-4">
                  <summary className="flex items-center justify-between gap-3 text-[13px] font-semibold text-biru-tua">
                    <span>Sambil menunggu: 3 ide dari resep lokal kami (tanpa AI)</span>
                    <IkonPanahBawah className="panah h-4 w-4 shrink-0 transition-transform" />
                  </summary>
                  <div className="mt-4 grid gap-4 lg:grid-cols-3">
                    {cadangan.map((h, i) => (
                      <KartuResep
                        key={h.resep.slug}
                        hasil={h}
                        peringkat={i + 1}
                        punya={punyaCadangan}
                      />
                    ))}
                  </div>
                </details>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
