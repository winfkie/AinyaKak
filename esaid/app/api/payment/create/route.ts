import { NextResponse } from "next/server";
import { demoAllowed, missingSumopodFields, orderView, PAYMENT_SETUP_STEPS } from "@/lib/payment";
import { createOrder, getEssay, getSession, updateOrder } from "@/lib/store";
import { buildChargePayload, createQrisCharge, sumopodSettings } from "@/lib/sumopod";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/server";
import { PRICE_SESSION, PRICE_SPRINT } from "@/lib/types";
import type { OrderProduct, SessionKind } from "@/lib/types";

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
  if (product !== "session" && product !== "sprint") {
    return NextResponse.json({ error: "product harus 'session' atau 'sprint'." }, { status: 400 });
  }

  const kind = body.kind === "essay" || body.kind === "interview" ? (body.kind as SessionKind) : undefined;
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

  if (product === "session") {
    if (!kind) {
      return NextResponse.json({ error: "kind wajib untuk membuka satu sesi." }, { status: 400 });
    }

    // Tanpa sessionId (dibeli dari navbar / halaman lain): setelah PAID kredit 1 sesi
    // sesuai kind ditambahkan ke kuota akun.
    if (!sessionId) {
      // lanjut membuat order
    } else if (kind === "interview") {
      const session = await getSession(sessionId);
      if (!session) return NextResponse.json({ error: "Sesi wawancara tidak ditemukan." }, { status: 404 });
      if (session.userId && session.userId !== user?.id) {
        return NextResponse.json({ error: "Sesi ini milik akun lain." }, { status: 403 });
      }
      if (session.unlocked) return NextResponse.json({ error: "Sesi ini sudah terbuka." }, { status: 409 });
    } else {
      const essay = await getEssay(sessionId);
      if (!essay) return NextResponse.json({ error: "Sesi esai tidak ditemukan." }, { status: 404 });
      if (essay.userId && essay.userId !== user?.id) {
        return NextResponse.json({ error: "Sesi ini milik akun lain." }, { status: 403 });
      }
      if (essay.unlocked) return NextResponse.json({ error: "Sesi ini sudah terbuka." }, { status: 409 });
    }
  }

  const settings = sumopodSettings();
  const amount = product === "sprint" ? PRICE_SPRINT : PRICE_SESSION;

  const order = createOrder({
    product: product as OrderProduct,
    kind,
    amount,
    sessionId,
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
    instructions: PAYMENT_SETUP_STEPS.map((step) => step.replace("{APP_URL}", settings.appUrl)),
    endpoint: `${settings.baseUrl}${settings.paymentPath}`,
    webhookConfigured: settings.webhookConfigured,
  };

  if (!settings.configured) {
    return NextResponse.json({
      ...base,
      configured: false,
      message: "Pembayaran QRIS siap dibuat. Selesaikan pemindaian untuk membuka akses.",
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
      message: "Order dibuat, tetapi QRIS belum bisa ditampilkan. Coba lagi sebentar.",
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
      charge.qrString || charge.qrUrl ? undefined : "QRIS belum tersedia dari penyedia pembayaran.",
    message: "Order QRIS dibuat.",
  });
}
