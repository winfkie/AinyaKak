import { NextResponse } from "next/server";
import { Webhook } from "svix";

import {
  angkaPertama,
  bacaEnvPembayaran,
  buatKlienAdmin,
  namaField,
  teksPertama,
} from "@/lib/pembayaran";

/**
 * Webhook SumoPod Managed Payment.
 *
 * - Body dibaca MENTAH (tanpa parsing dulu) karena tanda tangan Svix
 *   dihitung dari byte aslinya.
 * - Route ini tidak boleh kena redirect/proteksi login: lihat matcher di
 *   proxy.ts yang mengecualikan /api/webhooks.
 * - Gagal database -> 500 supaya provider mengirim ulang.
 */

export const maxDuration = 10;

type Isi = Record<string, unknown>;

const objek = (nilai: unknown): Isi =>
  nilai && typeof nilai === "object" && !Array.isArray(nilai) ? (nilai as Isi) : {};

export async function POST(permintaan: Request) {
  const env = bacaEnvPembayaran();

  if (!env?.webhookSecret) {
    console.warn("[webhook] SUMOPOD_PAY_WEBHOOK_SECRET belum diisi");
    return NextResponse.json({ pesan: "belum siap" }, { status: 503 });
  }

  const mentah = await permintaan.text();

  // svix 2.x: verify() hanya memeriksa tanda tangan (tidak mengembalikan isi),
  // jadi body diurai sendiri setelah lolos verifikasi.
  try {
    new Webhook(env.webhookSecret).verify(mentah, {
      "svix-id": permintaan.headers.get("svix-id") ?? "",
      "svix-timestamp": permintaan.headers.get("svix-timestamp") ?? "",
      "svix-signature": permintaan.headers.get("svix-signature") ?? "",
    });
  } catch (galat) {
    console.warn(
      "[webhook] tanda tangan tidak valid:",
      galat instanceof Error ? galat.message : "tak dikenal",
    );
    return NextResponse.json({ pesan: "tanda tangan tidak valid" }, { status: 401 });
  }

  let terverifikasi: unknown;
  try {
    terverifikasi = JSON.parse(mentah);
  } catch {
    console.warn("[webhook] body bukan JSON");
    return NextResponse.json({ pesan: "body tidak dikenali" }, { status: 400 });
  }

  const akar = objek(terverifikasi);
  const data = objek(akar.data);

  // Nama event: SumoPod mengirim "event_type" di level atas. "type"/"event"
  // tetap didukung sebagai cadangan (di akar maupun di dalam `data`).
  const tipe = teksPertama(
    akar.event_type,
    akar.type,
    akar.event,
    data.event_type,
    data.type,
    data.event,
  );

  // Field bisa ada di dalam `data` atau di level atas.
  const ambil = (...nama: string[]): unknown => {
    for (const kunci of nama) {
      const dalamData = data[kunci];
      if (dalamData !== undefined && dalamData !== null && dalamData !== "") return dalamData;
      const diAkar = akar[kunci];
      if (diAkar !== undefined && diAkar !== null && diAkar !== "") return diAkar;
    }
    return undefined;
  };

  const orderId = teksPertama(ambil("order_id", "orderId"));
  const paymentId = teksPertama(ambil("payment_id", "paymentId", "id"));
  const nominal = angkaPertama(ambil("amount", "total_amount", "totalAmount"));

  if (!tipe) {
    console.warn(
      "[webhook] tipe event tidak ada. field di data:",
      namaField(data),
      "| field di akar:",
      namaField(akar),
    );
    return NextResponse.json({ pesan: "tipe event tidak dikenali" }, { status: 400 });
  }

  // Uji koneksi dari dashboard: jangan menyentuh data.
  if (tipe === "payment.test") {
    return NextResponse.json({ ok: true, diterima: tipe });
  }

  const statusBaru =
    tipe === "payment.completed"
      ? "completed"
      : tipe === "payment.failed"
        ? "failed"
        : tipe === "payment.expired"
          ? "expired"
          : null;

  // Event lain: cukup dibalas 200 supaya provider tidak mengirim ulang.
  if (!statusBaru) {
    return NextResponse.json({ ok: true, diabaikan: tipe });
  }

  if (!orderId) {
    console.warn(
      "[webhook]",
      tipe,
      "tanpa order_id. field di data:",
      namaField(data),
      "| field di akar:",
      namaField(akar),
    );
    return NextResponse.json({ pesan: "order_id tidak ada" }, { status: 400 });
  }

  const admin = buatKlienAdmin();
  if (!admin) {
    console.warn("[webhook] SUPABASE_SERVICE_ROLE_KEY belum diisi");
    return NextResponse.json({ pesan: "belum siap" }, { status: 500 });
  }

  if (statusBaru === "completed") {
    const { error } = await admin.rpc("aktifkan_premium", {
      p_order_id: orderId,
      p_payment_id: paymentId,
      p_amount: nominal,
    });

    if (error) {
      console.warn("[webhook] aktifkan_premium gagal:", error.message);
      return NextResponse.json({ pesan: "gagal memproses" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, diterima: tipe });
  }

  const { error } = await admin.rpc("tandai_pembayaran", {
    p_order_id: orderId,
    p_status: statusBaru,
    p_payment_id: paymentId,
  });

  if (error) {
    console.warn("[webhook] tandai_pembayaran gagal:", error.message);
    return NextResponse.json({ pesan: "gagal memproses" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, diterima: tipe });
}
