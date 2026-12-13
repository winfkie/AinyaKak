import "server-only";

import { profilById } from "@/lib/profil";
import type { ProfilId, ResepAI } from "@/lib/types";

/**
 * Lapisan AI dietskuy.
 *
 * Semua kredensial dibaca dari environment (AI_BASE_URL, AI_MODEL, AI_API_KEY)
 * dan hanya dipakai di server. File ini ditandai "server-only" supaya tidak
 * mungkin ikut ter-bundle ke browser.
 */

const BATAS_WAKTU_MS = 60_000;
const MAKS_TOKEN = 3_000;
const PERCOBAAN_MAKS = 2;

/** Konfigurasi AI belum lengkap — bukan salah pengguna. */
export class AiTidakSiap extends Error {
  constructor(pesan = "Konfigurasi AI belum lengkap") {
    super(pesan);
    this.name = "AiTidakSiap";
  }
}

/** Jawaban AI tidak bisa dipakai setelah dicoba ulang. */
export class AiGagal extends Error {
  /** Status HTTP dari penyedia, kalau ada. */
  readonly status?: number;

  constructor(pesan = "Jawaban AI tidak valid", status?: number) {
    super(pesan);
    this.name = "AiGagal";
    this.status = status;
  }
}

type Env = { baseUrl: string; model: string; apiKey: string };

function bacaEnv(): Env {
  const baseUrl = process.env.AI_BASE_URL?.trim();
  const model = process.env.AI_MODEL?.trim();
  const apiKey = process.env.AI_API_KEY?.trim();

  if (!baseUrl || !model || !apiKey) {
    throw new AiTidakSiap("AI_BASE_URL / AI_MODEL / AI_API_KEY belum diisi");
  }

  return { baseUrl: baseUrl.replace(/\/+$/, ""), model, apiKey };
}

/** Terima base URL dengan atau tanpa "/chat/completions". */
function alamatChat(baseUrl: string) {
  return /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
}

const ATURAN = `Kamu koki rumahan Indonesia sekaligus ahli gizi praktis. Tugasmu: memberi 3 resep yang benar-benar bisa dimasak dari bahan yang disebut pengguna.

FORMAT JAWABAN
Balas HANYA satu objek JSON valid. Tanpa markdown, tanpa pagar kode, tanpa kalimat pembuka atau penutup.
Bentuknya persis:
{"resep":[{"nama":"...","bahan":[{"nama":"...","jumlah":"..."}],"langkah":["..."],"gizi":{"kalori":0,"protein":0,"karbo":0,"lemak":0}}]}

ATURAN WAJIB
1. Tepat 3 resep, diurutkan dari yang paling cocok dengan bahan pengguna.
2. Seluruh jawaban dalam bahasa Indonesia dengan huruf Latin saja. Jangan pakai Hangul, Hanzi, kana, aksara lain, atau emoji.
3. Tulis satuan lengkap: "gram", "mililiter", "sendok teh", "sendok makan", "butir", "siung", "buah", "lembar", "batang", "ruas". Jangan disingkat jadi g, ml, sdt, sdm.
4. "bahan": 4 sampai 9 baris, setiap baris punya "nama" dan "jumlah" (contoh: "2 butir", "150 gram").
5. "langkah": 4 sampai 7 langkah, satu kalimat per langkah, berurutan dan bisa langsung dipraktikkan.
6. "gizi": angka bulat untuk SATU porsi. "kalori" dalam kkal, "protein", "karbo", dan "lemak" dalam gram. Nilainya harus realistis.
7. Pakai bahan pengguna sebagai bahan utama. Bahan tambahan maksimal 3 per resep, hanya dari dapur Indonesia yang umum: bawang merah, bawang putih, cabai, garam, gula, kecap manis, saus tiram, minyak goreng, tepung terigu, tepung beras, santan, daun bawang, seledri, kemangi, jeruk limau. Jangan mengarang bahan langka seperti daun jambu, daun kelor kering, atau bumbu impor.
8. Sesuaikan porsi, teknik, dan jenis masakan dengan profil pengguna.
9. Jangan menulis catatan, komentar, atau penjelasan apa pun di luar JSON.
10. Jangan memakai garis bawah (_) atau tanda bintang di dalam teks. Tulis takaran dengan spasi biasa, contoh: "1 sendok teh garam".
11. Setiap langkah diawali kata kerja bahasa Indonesia yang utuh (Potong, Panaskan, Tumis, Masukkan, Aduk, Sajikan). Jangan mencampur kata bahasa Inggris dan jangan memotong kata.
12. "nama" resep 2 sampai 5 kata, memakai nama masakan Indonesia yang lazim (Sop, Tumis, Perkedel, Orek, Pepes, Bakwan, Sate, Gado-gado). Jangan mengulang kata yang sama dan jangan memakai istilah asing seperti "Mashed Potato".`;

function susunPesan(bahan: string[], profil: ProfilId, ulang: boolean) {
  const info = profilById(profil);
  const pengguna = [
    `Bahan yang ada di kulkas: ${bahan.join(", ")}.`,
    `Profil pemasak: ${info?.nama ?? "umum"} — ${info?.deskripsi ?? "masak sehari-hari"}.`,
    "Buat 3 resep sekarang dan balas hanya dengan JSON.",
  ];

  if (ulang) {
    pengguna.push(
      "Jawaban sebelumnya tidak bisa dipakai. Pastikan balasan HANYA objek JSON valid berisi tepat 3 resep, tanpa teks lain, tanpa pagar kode.",
    );
  }

  return [
    { role: "system" as const, content: ATURAN },
    { role: "user" as const, content: pengguna.join("\n") },
  ];
}

/**
 * Banyak model "reasoning" (mis. MiniMax di NVIDIA NIM) menghabiskan seluruh
 * jatah token untuk berpikir, sehingga `content` kosong dan hasilnya hang.
 * Dua petunjuk di bawah ini mematikannya. Provider yang tidak mengenal
 * parameternya akan menolak dengan 400/422, lalu dicoba ulang tanpa petunjuk.
 */
function badanPermintaan(env: Env, pesan: ReturnType<typeof susunPesan>, tanpaNalar: boolean) {
  const badan: Record<string, unknown> = {
    model: env.model,
    messages: pesan,
    temperature: 0.6,
    max_tokens: MAKS_TOKEN,
    stream: false,
  };

  if (tanpaNalar) {
    badan.reasoning_effort = "low";
    badan.chat_template_kwargs = { thinking: false };
  }

  return badan;
}

async function panggilModel(
  env: Env,
  pesan: ReturnType<typeof susunPesan>,
  tanpaNalar = true,
) {
  let res: Response;

  try {
    res = await fetch(alamatChat(env.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.apiKey}`,
      },
      body: JSON.stringify(badanPermintaan(env, pesan, tanpaNalar)),
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
      cache: "no-store",
    });
  } catch (galat) {
    // Simpan alasannya untuk log server; pengguna tetap dapat pesan ramah.
    const sebab = galat instanceof Error ? `${galat.name}: ${galat.message}` : "galat jaringan";
    throw new AiGagal(`tidak bisa menghubungi penyedia AI (${sebab})`);
  }

  if (!res.ok) {
    // Detail hanya untuk log server, tidak pernah diteruskan ke browser.
    const detail = await res.text().catch(() => "");
    throw new AiGagal(`HTTP ${res.status}: ${detail.slice(0, 240)}`, res.status);
  }

  const data = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: unknown } }[];
  } | null;

  const isi = data?.choices?.[0]?.message?.content;
  if (typeof isi !== "string" || !isi.trim()) throw new AiGagal("jawaban kosong");

  return isi;
}

/** Ambil objek JSON dari jawaban yang mungkin dibungkus ``` atau teks lain. */
export function ambilJson(teks: string): unknown {
  const bersih = teks.replace(/^\uFEFF/, "").trim();

  const pagar = bersih.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const isi = (pagar ? pagar[1] : bersih).trim();

  const awal = isi.indexOf("{");
  const akhir = isi.lastIndexOf("}");
  if (awal === -1 || akhir <= awal) throw new AiGagal("tidak ada objek JSON");

  try {
    return JSON.parse(isi.slice(awal, akhir + 1));
  } catch {
    throw new AiGagal("JSON tidak valid");
  }
}

/**
 * Buang aksara non-Latin (Hangul, Hanzi, kana, Sirilik, Arab, Thai, emoji, dst).
 * Hanya huruf Latin, angka, tanda baca umum, dan spasi yang dipertahankan.
 */
export function bersihkanTeks(nilai: string): string {
  return nilai
    .replace(
      /[^\t\n\r\x20-\x7E\u00A0-\u024F\u2010-\u2027\u2030-\u205E\u20AC\u2116]/g,
      "",
    )
    // Model kadang menempelkan garis bawah / bintang di takaran: "1_sendok teh".
    .replace(/[_*]+/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function teks(nilai: unknown, maks: number): string {
  if (typeof nilai !== "string") return "";
  return bersihkanTeks(nilai).slice(0, maks).trim();
}

function angka(nilai: unknown): number {
  const mentah =
    typeof nilai === "number"
      ? nilai
      : Number(String(nilai ?? "").replace(/[^\d.,-]/g, "").replace(",", "."));
  if (!Number.isFinite(mentah) || mentah <= 0) return 0;
  return Math.min(Math.round(mentah), 9_999);
}

function objek(nilai: unknown): Record<string, unknown> {
  return nilai && typeof nilai === "object" ? (nilai as Record<string, unknown>) : {};
}

function normalisasiResep(nilai: unknown): ResepAI | null {
  const data = objek(nilai);
  const nama = teks(data.nama, 90);
  if (!nama) return null;

  const bahan = (Array.isArray(data.bahan) ? data.bahan : [])
    .map((item) => {
      if (typeof item === "string") return { nama: teks(item, 80), jumlah: "" };
      const b = objek(item);
      return {
        nama: teks(b.nama ?? b.name, 80),
        jumlah: teks(b.jumlah ?? b.takaran ?? b.amount, 40),
      };
    })
    .filter((b) => b.nama.length > 0)
    .slice(0, 14);

  const langkah = (Array.isArray(data.langkah) ? data.langkah : [])
    .map((item) => teks(typeof item === "string" ? item : objek(item).teks, 280))
    .filter(Boolean)
    .slice(0, 10);

  const g = objek(data.gizi ?? data.nutrisi);
  const gizi = {
    kalori: angka(g.kalori ?? g.kcal ?? g.energi),
    protein: angka(g.protein),
    karbo: angka(g.karbo ?? g.karbohidrat ?? g.carbs),
    lemak: angka(g.lemak ?? g.fat),
  };

  if (bahan.length < 2 || langkah.length < 2 || gizi.kalori === 0) return null;

  return { nama, bahan, langkah, gizi };
}

/**
 * Minta 3 resep ke model. Kalau jawaban kosong / bukan JSON valid / error,
 * otomatis dicoba sekali lagi; kalau tetap gagal, lempar AiGagal.
 */
export async function buatResepAI(bahan: string[], profil: ProfilId): Promise<ResepAI[]> {
  const env = bacaEnv();
  let alasan = "tidak diketahui";
  let tanpaNalar = true;

  for (let percobaan = 1; percobaan <= PERCOBAAN_MAKS; percobaan += 1) {
    try {
      const isi = await panggilModel(env, susunPesan(bahan, profil, percobaan > 1), tanpaNalar);
      const data = ambilJson(isi);
      const daftar = Array.isArray(objek(data).resep)
        ? (objek(data).resep as unknown[])
        : Array.isArray(data)
          ? data
          : [];

      const resep = daftar
        .map(normalisasiResep)
        .filter((item): item is ResepAI => item !== null);

      if (resep.length >= 3) return resep.slice(0, 3);
      alasan = `hanya ${resep.length} resep valid`;
    } catch (galat) {
      if (galat instanceof AiTidakSiap) throw galat;
      alasan = galat instanceof Error ? galat.message : "galat tak dikenal";
      // Provider tidak mengenal petunjuk "tanpa nalar": coba lagi dengan badan polos.
      if (galat instanceof AiGagal && (galat.status === 400 || galat.status === 422)) {
        tanpaNalar = false;
      }
    }

    console.warn(`[ai] percobaan ${percobaan} gagal: ${alasan}`);
  }

  throw new AiGagal(alasan);
}
