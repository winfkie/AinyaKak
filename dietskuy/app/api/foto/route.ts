import { NextResponse } from "next/server";

import { AiGagal, AiTidakSiap } from "@/lib/ai";
import { kenaliBahanFoto } from "@/lib/ai-vision";
import {
  PESAN_BELUM_SIAP,
  PESAN_JATAH_HABIS,
  pakaiJatah,
  type Jatah,
} from "@/lib/jatah-foto";
import { ambilPengguna } from "@/lib/supabase/server";

export const maxDuration = 130;

const PESAN_GAGAL = "Foto belum terbaca, coba foto lagi atau ketik bahannya.";
const PESAN_KOSONG = "Belum ada bahan yang kelihatan di foto. Coba foto lebih dekat atau ketik bahannya.";
const PESAN_BELUM_MASUK = "Masuk dulu ya buat pakai fitur foto. Ngetik bahan tetap bisa tanpa login.";
const MAKS_KARAKTER = 4_000_000; // sekitar 3 MB setelah decode

/** Bentuk jatah yang boleh dikirim ke browser. */
function bentukJatah(jatah: Jatah) {
  return {
    terpakai: jatah.terpakai,
    batas: jatah.batas,
    sisa: jatah.sisa,
    premium: jatah.premium,
  };
}

export async function POST(req: Request) {
  // Fitur foto khusus pengguna yang sudah login.
  const pengguna = await ambilPengguna();
  if (!pengguna) {
    return NextResponse.json({ pesan: PESAN_BELUM_MASUK }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ pesan: "Fotonya belum masuk. Coba pilih ulang ya." }, { status: 400 });
  }

  const gambar = (body as { gambar?: unknown } | null)?.gambar;

  // Validasi dulu, supaya permintaan rusak tidak memotong jatah.
  if (typeof gambar !== "string" || !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(gambar)) {
    return NextResponse.json({ pesan: "Fotonya belum masuk. Coba pilih ulang ya." }, { status: 400 });
  }

  if (gambar.length > MAKS_KARAKTER) {
    return NextResponse.json({ pesan: "Fotonya kegedean. Coba foto ulang ya." }, { status: 413 });
  }

  // Jatah dipotong SEBELUM AI dipanggil. Batas dijaga atomik di database.
  const jatah = await pakaiJatah();

  if (!jatah) {
    console.warn("[api/foto] jatah tidak bisa dipastikan — sudah jalankan supabase/batas-foto.sql?");
    return NextResponse.json({ pesan: PESAN_BELUM_SIAP }, { status: 503 });
  }

  if (!jatah.diizinkan) {
    return NextResponse.json(
      { pesan: PESAN_JATAH_HABIS, jatah: bentukJatah(jatah) },
      { status: 429 },
    );
  }

  try {
    const bahan = await kenaliBahanFoto(gambar);
    return NextResponse.json({ bahan, jatah: bentukJatah(jatah) });
  } catch (galat) {
    // AI menjawab tapi tidak menemukan bahan: jatah tetap terpakai.
    if (galat instanceof AiGagal && /tidak ada bahan/i.test(galat.message)) {
      return NextResponse.json({ pesan: PESAN_KOSONG, jatah: bentukJatah(jatah) }, { status: 200 });
    }

    // Panggilan AI gagal. Jatah TIDAK dikembalikan (sesuai aturan: satu foto
    // dari pengguna = satu jatah, berapa pun percobaan internal ke AI).
    if (galat instanceof AiTidakSiap) {
      console.warn("[api/foto] konfigurasi AI belum lengkap");
      return NextResponse.json(
        { pesan: PESAN_GAGAL, jatah: bentukJatah(jatah) },
        { status: 503 },
      );
    }

    console.warn("[api/foto] gagal:", galat instanceof Error ? galat.message : "tak dikenal");
    return NextResponse.json(
      { pesan: PESAN_GAGAL, jatah: bentukJatah(jatah) },
      { status: 502 },
    );
  }
}
