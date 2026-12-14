import { NextResponse } from "next/server";
import { demoAllowed, orderView } from "@/lib/payment";
import { getOrder, markOrderPaid } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Simulasi pelunasan untuk demo lokal (tanpa kredensial Sumopod
 * atau saat ALLOW_PAYMENT_SIMULATION=true).
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body request harus JSON valid." }, { status: 400 });
  }

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId) {
    return NextResponse.json({ error: "orderId wajib diisi." }, { status: 400 });
  }

  if (!demoAllowed()) {
    return NextResponse.json(
      { error: "Simulasi pembayaran dinonaktifkan. Set ALLOW_PAYMENT_SIMULATION=true untuk mengaktifkan." },
      { status: 403 },
    );
  }

  const existing = getOrder(orderId);
  if (!existing) {
    return NextResponse.json({ error: `Order ${orderId} tidak ditemukan.` }, { status: 404 });
  }

  const order =
    existing.status === "PAID" ? existing : await markOrderPaid(orderId, "simulation");
  if (!order) {
    return NextResponse.json({ error: "Gagal menandai order sebagai PAID." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    simulated: true,
    order: orderView(order),
    status: order.status,
    paid: order.status === "PAID",
    unlockToken: order.unlockToken,
    message: "Pembayaran disimulasikan sebagai PAID. Kunci konten dibuka.",
  });
}
