import { NextResponse } from "next/server";

import { AiTidakSiap, buatResepAI } from "@/lib/ai";
import { profilById } from "@/lib/profil";
import type { ProfilId } from "@/lib/types";

export const maxDuration = 130;

const PESAN_GAGAL = "Resepnya belum jadi. Coba lagi sebentar ya.";

export async function POST(req: Request) {
  let mentah: unknown;
  try {
    mentah = await req.json();
  } catch {
    return NextResponse.json({ pesan: "Permintaan tidak valid." }, { status: 400 });
  }

  const data = (mentah ?? {}) as Record<string, unknown>;

  const bahan = (Array.isArray(data.bahan) ? data.bahan : [])
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.replace(/\s+/g, " ").trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);

  const profilId = typeof data.profil === "string" ? data.profil : "";

  if (bahan.length === 0 || !profilById(profilId as ProfilId)) {
    return NextResponse.json(
      { pesan: "Isi bahan dan pilih profil dulu ya." },
      { status: 400 },
    );
  }

  try {
    const resep = await buatResepAI(bahan, profilId as ProfilId);
    return NextResponse.json({ resep });
  } catch (galat) {
    // Detail teknis hanya masuk log server, tidak pernah ke browser.
    console.error(
      "[api/resep]",
      galat instanceof Error ? `${galat.name}: ${galat.message}` : String(galat),
    );

    const status = galat instanceof AiTidakSiap ? 503 : 502;
    return NextResponse.json({ pesan: PESAN_GAGAL }, { status });
  }
}
