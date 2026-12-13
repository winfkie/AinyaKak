import { RESEP } from "@/lib/data/resep";
import type { Hasil, ProfilId, Resep } from "@/lib/types";

export type KamusBahan = {
  id: string;
  label: string;
  emoji: string;
  alias: string[];
  sayur?: boolean;
};

/**
 * Kamus bahan baku. `alias` dicocokkan per kata (bukan substring mentah),
 * jadi "dada ayam" tetap terbaca sebagai ayam, tapi "kolang-kaling" tidak
 * dianggap kol.
 */
export const KAMUS: KamusBahan[] = [
  { id: "nasi", label: "Nasi", emoji: "🍚", alias: ["nasi", "nasi putih", "nasi sisa", "beras"] },
  { id: "telur", label: "Telur", emoji: "🥚", alias: ["telur", "telor", "egg", "telur ayam"] },
  { id: "mie", label: "Mie", emoji: "🍜", alias: ["mie", "mi", "mie instan", "indomie", "noodle"] },
  { id: "tempe", label: "Tempe", emoji: "🟫", alias: ["tempe", "tempeh"] },
  { id: "tahu", label: "Tahu", emoji: "⬜", alias: ["tahu", "tofu"] },
  { id: "ayam", label: "Ayam", emoji: "🍗", alias: ["ayam", "daging ayam", "fillet ayam", "dada ayam", "paha ayam", "chicken"] },
  { id: "sarden", label: "Sarden", emoji: "🐟", alias: ["sarden", "sardines", "ikan kaleng"] },
  { id: "ikan", label: "Ikan", emoji: "🐟", alias: ["ikan", "dori", "kakap", "nila", "salmon", "tuna", "fish"] },
  { id: "bakso", label: "Bakso", emoji: "🟤", alias: ["bakso", "baso"] },
  { id: "tomat", label: "Tomat", emoji: "🍅", alias: ["tomat", "tomato"], sayur: true },
  { id: "wortel", label: "Wortel", emoji: "🥕", alias: ["wortel", "carrot"], sayur: true },
  { id: "sawi", label: "Sawi", emoji: "🥬", alias: ["sawi", "selada", "lettuce", "pakcoy", "pak coy"], sayur: true },
  { id: "kol", label: "Kol", emoji: "🥬", alias: ["kol", "kubis", "cabbage"], sayur: true },
  { id: "buncis", label: "Buncis", emoji: "🫛", alias: ["buncis", "beans"], sayur: true },
  { id: "kentang", label: "Kentang", emoji: "🥔", alias: ["kentang", "potato"], sayur: true },
  { id: "brokoli", label: "Brokoli", emoji: "🥦", alias: ["brokoli", "broccoli"], sayur: true },
  { id: "bayam", label: "Bayam", emoji: "🌿", alias: ["bayam", "spinach"], sayur: true },
  { id: "timun", label: "Timun", emoji: "🥒", alias: ["timun", "mentimun", "cucumber"], sayur: true },
  { id: "keju", label: "Keju", emoji: "🧀", alias: ["keju", "cheese", "cheddar"] },
  { id: "yogurt", label: "Yogurt", emoji: "🥛", alias: ["yogurt", "yoghurt"] },
  { id: "susu", label: "Susu", emoji: "🥛", alias: ["susu", "milk", "uht"] },
  { id: "pisang", label: "Pisang", emoji: "🍌", alias: ["pisang", "banana"] },
  { id: "oat", label: "Oat", emoji: "🌾", alias: ["oat", "oatmeal", "havre"] },
  { id: "jahe", label: "Jahe", emoji: "🫚", alias: ["jahe", "ginger"] },
  { id: "bawang-bombay", label: "Bawang bombay", emoji: "🧅", alias: ["bawang bombay", "bombay", "onion"] },
];

const SAYUR_GENERIK = ["sayur", "sayuran", "vegetable", "veggie", "veg"];

export const PILIHAN_CEPAT = [
  "telur",
  "nasi",
  "ayam",
  "tempe",
  "tahu",
  "sawi",
  "tomat",
  "wortel",
  "keju",
  "pisang",
];

function normalisasi(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ubah daftar bahan ketikan pengguna jadi himpunan id kanonik. */
export function deteksiBahan(bahan: string[]): Set<string> {
  const teks = ` ${normalisasi(bahan.join(" "))} `;
  const hasil = new Set<string>();

  for (const item of KAMUS) {
    for (const alias of item.alias) {
      if (teks.includes(` ${normalisasi(alias)} `)) {
        hasil.add(item.id);
        break;
      }
    }
  }

  // Kalau pengguna cuma menulis "sayur", anggap semua jenis sayur tersedia.
  const adaSayurGenerik = SAYUR_GENERIK.some((kata) => teks.includes(` ${kata} `));
  if (adaSayurGenerik) {
    for (const item of KAMUS) {
      if (item.sayur) hasil.add(item.id);
    }
  }

  return hasil;
}

export function infoBahan(id: string): KamusBahan | undefined {
  return KAMUS.find((b) => b.id === id);
}

export function labelBahan(id: string): string {
  return infoBahan(id)?.label ?? id;
}

/** Kenali satu ketikan bebas, mis. "dada ayam" -> info ayam. */
export function kenaliBahan(teks: string): KamusBahan | undefined {
  const ids = deteksiBahan([teks]);
  for (const id of ids) {
    const info = infoBahan(id);
    if (info) return info;
  }
  return undefined;
}

function kunciResep(resep: Resep): string[] {
  return resep.bahan.filter((b) => b.kunci && b.id).map((b) => b.id as string);
}

/**
 * Skor sederhana dan bisa dijelaskan:
 * - tiap bahan utama yang ada: +10
 * - rasio kecocokan bahan utama: sampai +8
 * - tiap bahan utama yang belum ada: -2
 * - cocok dengan profil pilihan: +7 (profil utama) / +4 (profil pendukung)
 */
export function cariRekomendasi(
  bahan: string[],
  profil: ProfilId | null,
  jumlah = 3,
): Hasil[] {
  const punya = deteksiBahan(bahan);

  const dinilai = RESEP.map((resep) => {
    const kunci = kunciResep(resep);
    const cocok = kunci.filter((id) => punya.has(id));
    const kurang = kunci.filter((id) => !punya.has(id));
    const rasio = kunci.length > 0 ? cocok.length / kunci.length : 0;

    let skor = cocok.length * 10 + rasio * 8 - kurang.length * 2;
    if (profil) {
      if (resep.profil[0] === profil) skor += 7;
      else if (resep.profil.includes(profil)) skor += 4;
    }

    return { resep, cocok, kurang, skor };
  });

  const adaCocok = dinilai
    .filter((h) => h.cocok.length > 0)
    .sort((a, b) => b.skor - a.skor || a.resep.waktu - b.resep.waktu);

  const cadangan = dinilai
    .filter((h) => h.cocok.length === 0)
    .sort((a, b) => b.skor - a.skor || a.resep.waktu - b.resep.waktu);

  return [...adaCocok, ...cadangan].slice(0, jumlah);
}

export function ringkasBahan(bahan: string[], maks = 4): string {
  const bersih = bahan.filter(Boolean);
  if (bersih.length <= maks) return bersih.join(", ");
  return `${bersih.slice(0, maks).join(", ")} +${bersih.length - maks} lainnya`;
}
