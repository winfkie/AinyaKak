import { NextResponse } from "next/server";

import {
  HARGA_PREMIUM,
  alamatSitus,
  bacaEnvPembayaran,
  buatKlienAdmin,
  buatOrderId,
  mintaLinkBayar,
} from "@/lib/pembayaran";
import { ambilPengguna } from "@/lib/supabase/server";

export const maxDuration = 30;

const PESAN_BELUM_MASUK = "Masuk dulu ya buat beli Premium.";
const PESAN_BELUM_SIAP = "Pembayaran lagi disiapkan. Coba lagi nanti ya.";
const PESAN_GAGAL = "Belum bisa bikin pesanan. Coba lagi sebentar ya.";

export async function POST(permintaan: Request) {
  const pengguna = await ambilPengguna();
  if (!pengguna) {
    return NextResponse.json({ pesan: PESAN_BELUM_MASUK, masuk: true }, { status: 401 });
  }

  const env = bacaEnvPembayaran();
  const admin = buatKlienAdmin();

  if (!env || !admin) {
    console.warn("[checkout] konfigurasi pembayaran belum lengkap");
    return NextResponse.json({ pesan: PESAN_BELUM_SIAP }, { status: 503 });
  }

  const situs = alamatSitus(env, permintaan);
  const orderId = buatOrderId();

  // 1. Simpan dulu sebagai pending, baru minta link bayar ke provider.
  const { error: galatSimpan } = await admin.from("payments").insert({
    order_id: orderId,
    user_id: pengguna.id,
    amount: HARGA_PREMIUM,
    status: "pending",
  });

  if (galatSimpan) {
    console.warn("[checkout] gagal simpan order:", galatSimpan.message);
    return NextResponse.json({ pesan: PESAN_BELUM_SIAP }, { status: 503 });
  }

  const tandaiGagal = async () => {
    const { error } = await admin
      .from("payments")
      .update({ status: "failed" })
      .eq("order_id", orderId)
      .eq("status", "pending");
    if (error) console.warn("[checkout] gagal menandai order gagal:", error.message);
  };

  // 2. Minta link pembayaran. URL dasar dinormalkan supaya /api/v1 tidak dobel.
  const hasil = await mintaLinkBayar(env, { orderId, situs });

  if (!hasil.ok) {
    if (hasil.sebab === "ditolak") {
      console.warn("[checkout] provider menolak, status:", hasil.status, "field:", hasil.field);
    } else if (hasil.sebab === "tanpa-link") {
      console.warn("[checkout] link bayar tidak ada. field:", hasil.field);
    }
    await tandaiGagal();
    return NextResponse.json({ pesan: PESAN_GAGAL }, { status: 502 });
  }

  if (hasil.paymentId) {
    const { error } = await admin
      .from("payments")
      .update({ payment_id: hasil.paymentId })
      .eq("order_id", orderId);
    if (error) console.warn("[checkout] gagal simpan payment_id:", error.message);
  }

  return NextResponse.json({ url: hasil.link, order_id: orderId });
}
