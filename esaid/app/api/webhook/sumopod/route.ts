import { NextResponse } from "next/server";
import { getOrder, markOrderPaid, updateOrder } from "@/lib/store";
import {
  extractOrderId,
  extractPaymentStatus,
  sumopodSettings,
  verifyWebhookSignature,
} from "@/lib/sumopod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const settings = sumopodSettings();

  return NextResponse.json({
    ok: true,
    endpoint: "/api/webhook/sumopod",
    method: "POST",
    signatureHeader: "x-sumopod-signature",
    algorithm: "HMAC-SHA256 (hex) dari raw request body, secret = SUMOPOD_WEBHOOK_SECRET",
    configured: {
      webhookSecret: settings.webhookConfigured,
      apiKey: settings.apiKey.length > 0,
      merchantId: settings.merchantId.length > 0,
    },
    expectedPayload: {
      external_id: "SP-XXXXXXXX-XXXXXX",
      status: "PAID",
    },
  });
}

export async function POST(request: Request) {
  const settings = sumopodSettings();
  const raw = await request.text();

  let payload: unknown;
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body webhook bukan JSON valid.", receivedBytes: raw.length },
      { status: 400 },
    );
  }

  if (!settings.webhookConfigured) {
    return NextResponse.json(
      {
        ok: false,
        received: true,
        verified: false,
        paid: false,
        reason:
          "SUMOPOD_WEBHOOK_SECRET belum dikonfigurasi, jadi webhook tidak diverifikasi dan tidak membuka kunci konten.",
        configHint: "Set SUMOPOD_WEBHOOK_SECRET di .env.local lalu restart server.",
        payload,
      },
      { status: 503 },
    );
  }

  const signature =
    request.headers.get("x-sumopod-signature") ??
    request.headers.get("x-callback-signature") ??
    request.headers.get("x-signature");

  const verified = verifyWebhookSignature(raw, signature);
  if (!verified.ok) {
    return NextResponse.json(
      { ok: false, error: verified.reason, hint: "Pastikan signature = HMAC-SHA256 hex dari raw body." },
      { status: 401 },
    );
  }

  const orderId = extractOrderId(payload);
  const status = extractPaymentStatus(payload);

  if (!orderId) {
    return NextResponse.json(
      { ok: false, error: "external_id / reference_id order tidak ditemukan di payload.", payload },
      { status: 422 },
    );
  }

  const order = getOrder(orderId);
  if (!order) {
    return NextResponse.json(
      { ok: false, error: `Order ${orderId} tidak dikenal.`, orderId },
      { status: 404 },
    );
  }

  if (status === "PAID") {
    const paid = await markOrderPaid(orderId, "webhook");
    return NextResponse.json({
      ok: true,
      orderId,
      status: "PAID",
      paid: true,
      product: paid?.product,
      unlockToken: paid?.unlockToken,
    });
  }

  if (status) {
    updateOrder(orderId, { status, lastProviderStatus: status });
  }

  return NextResponse.json({
    ok: true,
    orderId,
    status: status ?? "IGNORED",
    paid: false,
    message: status ? "Status order diperbarui." : "Tidak ada status pembayaran yang dikenali di payload.",
  });
}
