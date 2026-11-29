import { NextResponse } from "next/server";
import { PLANS } from "@/lib/plans";
import { savePayment, type PaymentRecord } from "@/lib/payment-store";
import type { PlanId } from "@/lib/types";

export const dynamic = "force-dynamic";

const BASE_URL = (process.env.SUMOPOD_BASE_URL || "https://api.sumopod.com/v1").replace(/\/+$/, "");
const CREATE_PATH = process.env.SUMOPOD_QRIS_PATH || "/qris/create";

interface CreateBody {
  planId?: PlanId;
  planName?: string;
  amount?: number;
  customerName?: string;
  customerEmail?: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function pickString(source: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function makeOrderId(planId: PlanId): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `PETHRON-${planId.toUpperCase()}-${stamp}-${rand}`;
}

function makeDemoQrString(orderId: string, amount: number): string {
  return `00020101021226590014ID.CO.QRIS.WWW01189360091431234567890215ID1020030040050303UMI51440014ID.CO.QRIS.WWW0215ID20261129000010303UMI5204581253033605405${amount}5802ID5914PETHRON STUDIO6009SEMARANG61055027562240120${orderId}6304A1B2`;
}

export async function POST(request: Request) {
  let body: CreateBody;
  try {
    body = (await request.json()) as CreateBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Body bukan JSON yang valid." }, { status: 400 });
  }

  const plan = PLANS.find((item) => item.id === body.planId && item.id !== "free");
  if (!plan) {
    return NextResponse.json(
      { ok: false, error: "Plan tidak valid. Pilih Pro Solo atau Team Pack." },
      { status: 400 },
    );
  }

  const customerName = (body.customerName || "").trim().slice(0, 80);
  const customerEmail = (body.customerEmail || "").trim().slice(0, 120);
  if (!customerName || !customerEmail) {
    return NextResponse.json(
      { ok: false, error: "Nama dan email wajib diisi buat nerbitin QRIS." },
      { status: 400 },
    );
  }

  const orderId = makeOrderId(plan.id);
  const origin = new URL(request.url).origin;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || origin).replace(/\/+$/, "");
  const amount = plan.price;

  const payload: Record<string, unknown> = {
    merchant_id: process.env.SUMOPOD_MERCHANT_ID || "pending_review",
    order_id: orderId,
    amount,
    currency: "IDR",
    payment_method: "QRIS",
    description: `Pethron ${plan.name} - 1 bulan`,
    customer: { name: customerName, email: customerEmail },
    callback_url: `${appUrl}/api/sumopod/webhook`,
    metadata: { planId: plan.id, planName: plan.name, product: "pethron" },
  };

  const baseRecord: PaymentRecord = {
    orderId,
    planId: plan.id,
    planName: plan.name,
    amount,
    customerName,
    customerEmail,
    status: "PENDING",
    qrString: null,
    qrImageUrl: null,
    createdAt: Date.now(),
    payload,
  };

  const apiKey = process.env.SUMOPOD_API_KEY;
  const demoQr = makeDemoQrString(orderId, amount);

  if (!apiKey) {
    const record: PaymentRecord = {
      ...baseRecord,
      status: "PENDING",
      qrString: demoQr,
      upstreamMessage: "Mode Sandbox Lokal (SUMOPOD_API_KEY belum diisi).",
    };
    await savePayment(record);
    return NextResponse.json({
      ok: true,
      sandboxMode: true,
      orderId,
      planId: plan.id,
      planName: plan.name,
      amount,
      status: "PENDING",
      qrString: demoQr,
      qrImageUrl: null,
      payload,
      message: "Mode Sandbox Aktif: Pod Sumopod masih menunggu aktivasi/review.",
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${BASE_URL}${CREATE_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    const text = await response.text();
    let upstream: Record<string, unknown> = {};
    try {
      upstream = asRecord(JSON.parse(text));
    } catch {
      upstream = { raw: text.slice(0, 500) };
    }

    if (!response.ok) {
      throw new Error(
        pickString(upstream, ["message", "error", "detail"]) ||
          `Sumopod masih dalam review (HTTP ${response.status}).`,
      );
    }

    const data = asRecord(upstream.data ?? upstream);
    const qrString = pickString(data, [
      "qr_string",
      "qrString",
      "qris_string",
      "qr_payload",
      "qris_payload",
      "qr_content",
      "qr_code",
    ]);
    const qrImageUrl = pickString(data, [
      "qr_image_url",
      "qrImageUrl",
      "qr_url",
      "qrUrl",
      "qris_image_url",
      "image_url",
    ]);
    const rawStatus = pickString(data, ["status", "transaction_status", "payment_status"]);

    if (!qrString && !qrImageUrl) {
      throw new Error("Sumopod belum mengembalikan QRIS payload.");
    }

    const record: PaymentRecord = {
      ...baseRecord,
      status: rawStatus ? rawStatus.toUpperCase() : "PENDING",
      qrString,
      qrImageUrl,
    };
    await savePayment(record);

    return NextResponse.json({
      ok: true,
      sandboxMode: false,
      orderId,
      planId: plan.id,
      planName: plan.name,
      amount,
      status: record.status,
      qrString,
      qrImageUrl,
      payload,
    });
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Pod Sumopod masih dalam review (1-3 hari kerja).";
    const record: PaymentRecord = {
      ...baseRecord,
      status: "PENDING",
      qrString: demoQr,
      upstreamMessage: `Fallback Sandbox: ${reason}`,
    };
    await savePayment(record);

    return NextResponse.json({
      ok: true,
      sandboxMode: true,
      orderId,
      planId: plan.id,
      planName: plan.name,
      amount,
      status: "PENDING",
      qrString: demoQr,
      qrImageUrl: null,
      payload,
      message: `Pod Sumopod masih dalam proses review (${reason}). QRIS dialihkan otomatis ke Mode Sandbox agar alur pembayaran tetap bisa dites.`,
    });
  }
}
