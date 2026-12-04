import { NextResponse } from "next/server";
import {
  demoAllowed,
  missingSumopodFields,
  orderView,
  PAYMENT_SETUP_STEPS,
} from "@/lib/payment";
import { createOrder, getSession, updateOrder } from "@/lib/store";
import { buildChargePayload, createQrisCharge, sumopodSettings } from "@/lib/sumopod";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/server";
import { PRICE_IDR } from "@/lib/types";
import type { OrderProduct } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body request harus JSON valid." }, { status: 400 });
  }

  const product = body.product;
  if (product !== "essay" && product !== "interview") {
    return NextResponse.json({ error: "product harus 'essay' atau 'interview'." }, { status: 400 });
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId : undefined;

  const user = await getAuthUser();
  if (supabaseConfigured() && !user) {
    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_REQUIRED",
        error: "Masuk ke akunmu dulu supaya akses premium tersimpan.",
      },
      { status: 401 },
    );
  }

  if (product === "interview") {
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId wajib untuk produk interview." }, { status: 400 });
    }
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Sesi wawancara tidak ditemukan." }, { status: 404 });
    }
    if (session.unlocked) {
      return NextResponse.json({ error: "Sesi ini sudah terbuka." }, { status: 409 });
    }
  }

  const settings = sumopodSettings();
  const order = createOrder({
    product: product as OrderProduct,
    amount: PRICE_IDR,
    sessionId: product === "interview" ? sessionId : undefined,
    provider: settings.configured ? "sumopod" : "unconfigured",
    userId: user?.id,
    userEmail: user?.email,
  });

  const payload = buildChargePayload(order, settings);
  const base = {
    ok: true as const,
    order: orderView(order),
    payload,
    demoMode: demoAllowed(settings),
    missing: missingSumopodFields(settings),
    instructions: PAYMENT_SETUP_STEPS.map((step) =>
      step.replace("{APP_URL}", settings.appUrl),
    ),
    endpoint: `${settings.baseUrl}${settings.paymentPath}`,
    webhookConfigured: settings.webhookConfigured,
  };

  if (!settings.configured) {
    return NextResponse.json({
      ...base,
      configured: false,
      message:
        "Kredensial Sumopod belum dikonfigurasi. Transaksi dibuat dalam mode pratinjau — payload di bawah adalah yang akan dikirim ke Sumopod.",
    });
  }

  const charge = await createQrisCharge(order, settings);

  if (!charge.ok) {
    updateOrder(order.id, { note: charge.error });
    return NextResponse.json({
      ...base,
      configured: true,
      order: orderView(order),
      chargeError: charge.error,
      message: "Order dibuat, tetapi permintaan QRIS ke Sumopod gagal. Periksa kredensial dan endpoint.",
    });
  }

  const updated =
    updateOrder(order.id, {
      qrString: charge.qrString,
      qrUrl: charge.qrUrl,
      providerRef: charge.providerRef,
    }) ?? order;

  return NextResponse.json({
    ...base,
    configured: true,
    order: orderView(updated),
    chargeError:
      charge.qrString || charge.qrUrl
        ? undefined
        : "Sumopod merespons tanpa qr_string/qr_url. Periksa dokumentasi akunmu untuk format respons.",
    message: "Order QRIS dibuat.",
  });
}
