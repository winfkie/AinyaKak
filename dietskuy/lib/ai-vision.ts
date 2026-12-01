import "server-only";

import { AiGagal, AiTidakSiap, ambilJson, bersihkanTeks } from "@/lib/ai";

/**
 * Pengenalan bahan dari foto isi kulkas.
 * Kunci API hanya dibaca di server; foto tidak pernah disimpan ke disk.
 */

const BATAS_WAKTU_MS = 60_000;
const MAKS_TOKEN = 2_000;
const PERCOBAAN_MAKS = 2;
const MAKS_BAHAN = 15;

type Env = { baseUrl: string; model: string; apiKey: string };

function bacaEnv(): Env {
  const baseUrl = process.env.AI_BASE_URL?.trim();
  const model = process.env.AI_VISION_MODEL?.trim();
  const apiKey = process.env.AI_API_KEY?.trim();

  if (!baseUrl || !model || !apiKey) {
    throw new AiTidakSiap("AI_BASE_URL / AI_VISION_MODEL / AI_API_KEY belum diisi");
  }

  return { baseUrl: baseUrl.replace(/\/+$/, ""), model, apiKey };
}

function alamatChat(baseUrl: string) {
  return /\/chat\/completions$/i.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
}

const ATURAN = `Kamu asisten dapur. Kamu menerima satu foto isi kulkas, meja dapur, atau bahan makanan.
Tugasmu: sebutkan bahan makanan yang benar-benar terlihat di foto.

FORMAT JAWABAN
Balas HANYA satu objek JSON valid, tanpa markdown, tanpa pagar kode, tanpa kalimat lain.
Bentuknya persis: {"bahan":["telur","tomat","sawi hijau"]}

ATURAN WAJIB
1. Isi 1 sampai 15 bahan. Yang paling jelas terlihat ditulis lebih dulu.
2. Bahasa Indonesia, huruf Latin saja, huruf kecil semua, tanpa emoji, tanpa nama merek.
3. Pakai nama bahan yang lazim di Indonesia: "telur", "tomat", "sawi hijau", "dada ayam", "tempe", "tahu", "daun bawang".
4. Boleh menyebut bentuk potongan bila terlihat jelas (contoh: "wortel potong", "ayam fillet"). Jangan menebak isi kemasan yang tertutup.
5. Jangan menyebut bahan yang tidak terlihat. Jangan mengarang. Jangan menyebut alat masak, piring, atau kemasan.
6. Kalau foto bukan makanan, atau tidak ada bahan yang bisa dikenali, balas {"bahan":[]}.
7. Satu bahan satu entri, jangan diulang, jangan digabung jadi satu kalimat.`;

function normalisasiBahan(nilai: unknown): string[] {
  const mentah = Array.isArray(nilai) ? nilai : [];
  const hasil: string[] = [];
  const sudah = new Set<string>();

  for (const item of mentah) {
    const teks = bersihkanTeks(typeof item === "string" ? item : "")
      .replace(/^[-•*\d.\s]+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .slice(0, 40)
      .trim();

    if (!teks) continue;
    if (sudah.has(teks)) continue;

    sudah.add(teks);
    hasil.push(teks);
    if (hasil.length >= MAKS_BAHAN) break;
  }

  return hasil;
}

async function panggilModel(env: Env, gambar: string, ulang: boolean, tanpaNalar: boolean) {
  const catatan = ulang
    ? "\n\nJawaban sebelumnya tidak bisa dipakai. Balas HANYA objek JSON valid berbentuk {\"bahan\":[...]}, tanpa teks lain."
    : "";

  const badan: Record<string, unknown> = {
    model: env.model,
    messages: [
      { role: "system", content: ATURAN },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Sebutkan bahan makanan yang terlihat di foto ini. Balas hanya JSON.${catatan}`,
          },
          { type: "image_url", image_url: { url: gambar } },
        ],
      },
    ],
    temperature: 0.2,
    max_tokens: MAKS_TOKEN,
    stream: false,
  };

  if (tanpaNalar) {
    badan.reasoning_effort = "low";
    badan.chat_template_kwargs = { thinking: false };
  }

  let res: Response;
  try {
    res = await fetch(alamatChat(env.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.apiKey}`,
      },
      body: JSON.stringify(badan),
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
      cache: "no-store",
    });
  } catch (galat) {
    const sebab = galat instanceof Error ? `${galat.name}: ${galat.message}` : "galat jaringan";
    throw new AiGagal(`tidak bisa menghubungi penyedia AI (${sebab})`);
  }

  if (!res.ok) {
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

/**
 * Kirim foto (data URL JPEG) ke model vision dan ambil daftar bahan.
 * Kalau jawaban kosong / bukan JSON valid / error, dicoba sekali lagi.
 */
export async function kenaliBahanFoto(gambar: string): Promise<string[]> {
  const env = bacaEnv();
  let alasan = "tidak diketahui";
  let tanpaNalar = true;

  for (let percobaan = 1; percobaan <= PERCOBAAN_MAKS; percobaan += 1) {
    try {
      const isi = await panggilModel(env, gambar, percobaan > 1, tanpaNalar);
      const data = ambilJson(isi);
      const isiJson = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
      const daftar = normalisasiBahan(isiJson.bahan ?? isiJson.ingredients ?? isiJson.items);

      if (daftar.length > 0) return daftar;
      alasan = "tidak ada bahan yang dikenali";
    } catch (galat) {
      if (galat instanceof AiTidakSiap) throw galat;
      alasan = galat instanceof Error ? galat.message : "galat tak dikenal";
      if (galat instanceof AiGagal && (galat.status === 400 || galat.status === 422)) {
        tanpaNalar = false;
      }
    }

    console.warn(`[ai-vision] percobaan ${percobaan} gagal: ${alasan}`);
  }

  throw new AiGagal(alasan);
}
