import type { ProfilId } from "@/lib/types";

export type ProfilMeta = {
  id: ProfilId;
  nama: string;
  deskripsi: string;
  catatan: string;
};

export const PROFIL: ProfilMeta[] = [
  {
    id: "anak-kos",
    nama: "Anak kos",
    deskripsi: "Alat minim, 10-25 menit, bahan murah.",
    catatan: "Wajan / rice cooker",
  },
  {
    id: "ibu-rumah-tangga",
    nama: "Ibu rumah tangga",
    deskripsi: "Porsi keluarga, ramah anak, bisa dibatch.",
    catatan: "Dapur lengkap",
  },
  {
    id: "diet-kebugaran",
    nama: "Diet & kebugaran",
    deskripsi: "Tinggi protein, kalori dan makro terkontrol.",
    catatan: "Hitung kalori",
  },
];

export function profilById(id: ProfilId): ProfilMeta {
  return PROFIL.find((p) => p.id === id) ?? PROFIL[0];
}
