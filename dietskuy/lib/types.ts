export type ProfilId = "anak-kos" | "ibu-rumah-tangga" | "diet-kebugaran";

export type Bahan = {
  nama: string;
  jumlah: string;
  /** id kanonik untuk pencocokan, mis. "telur" */
  id?: string;
  /** bahan utama yang dinilai saat mencocokkan isi kulkas */
  kunci?: boolean;
  /** bumbu / pelengkap, tidak dihitung sebagai bahan utama */
  bumbu?: boolean;
};

export type Gizi = {
  kalori: number;
  protein: number;
  karbo: number;
  lemak: number;
  serat: number;
  natrium: number;
};

export type Resep = {
  slug: string;
  nama: string;
  tagline: string;
  emoji: string;
  waktu: number;
  porsi: number;
  tingkat: "Gampang" | "Sedang";
  alat: string[];
  bahan: Bahan[];
  langkah: string[];
  gizi: Gizi;
  profil: ProfilId[];
  tips: string;
};

export type Hasil = {
  resep: Resep;
  cocok: string[];
  kurang: string[];
  skor: number;
};

/** Gizi ringkas yang diminta dari AI (per porsi). */
export type GiziAI = {
  kalori: number;
  protein: number;
  karbo: number;
  lemak: number;
};

/** Bentuk resep yang dikembalikan endpoint /api/resep. */
export type ResepAI = {
  nama: string;
  bahan: { nama: string; jumlah: string }[];
  langkah: string[];
  gizi: GiziAI;
};
