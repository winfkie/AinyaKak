import { createHmac, timingSafeEqual } from "node:crypto";
import type { OrderStatus } from "./types";

const DEFAULT_BASE_URL = "https://api.sumopod.com/v1";

export interface SumopodSettings {
  baseUrl: string;
  paymentPath: string;
  apiKey: string;
  merchantId: string;
  webhookSecret: string;
  configured: boolean;
  webhookConfigured: boolean;
  appUrl: string;
}

export function sumopodSettings(): SumopodSettings {
  const apiKey = (process.env.SUMOPOD_API_KEY || "").trim();
  const merchantId = (process.env.SUMOPOD_MERCHANT_ID || "").trim();
  const webhookSecret = (process.env.SUMOPOD_WEBHOOK_SECRET || "").trim();
  const baseUrl = (process.env.SUMOPOD_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  const paymentPath = (process.env.SUMOPOD_PAYMENT_PATH || "/payments").trim();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").trim().replace(/\/+$/, "");

  return {
    baseUrl,
    paymentPath: paymentPath.startsWith("/") ? paymentPath : `/${paymentPath}`,
    apiKey,
    merchantId,
    webhookSecret,
    configured: apiKey.length > 0 && merchantId.length > 0,
    webhookConfigured: webhookSecret.length > 0,
    appUrl,
  };
}

/** Payload yang dikirim ke Sumopod — juga ditampilkan ke pengguna saat mode belum dikonfigurasi. */
function describeOrder(order: { product: string; kind?: string }): string {
  if (order.product === "sprint") return "ScholarPrep — Paket Sprint 1 Bulan";
  if (order.kind === "essay" || order.product === "essay") return "ScholarPrep — Unlock Sesi Esai";
  return "ScholarPrep — Unlock Sesi Wawancara";
}

export function buildChargePayload(
  order: { id: string; amount: number; product: string; kind?: string },
  settings: SumopodSettings,
): Record<string, unknown> {
  return {
    merchant_id: settings.merchantId || "<SUMOPOD_MERCHANT_ID>",
    external_id: order.id,
    reference_id: order.id,
    amount: order.amount,
    currency: "IDR",
    payment_method: "QRIS",
    description: describeOrder(order),
    callback_url: `${settings.appUrl}/api/webhook/sumopod`,
    return_url: `${settings.appUrl}/?order=${order.id}`,
    metadata: { product: order.product, kind: order.kind, source: "scholarprep" },
  };
}

export interface ChargeResult {
  ok: boolean;
  qrString?: string;
  qrUrl?: string;
  providerRef?: string;
  raw?: unknown;
  error?: string;
}

function pickString(source: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return undefined;
}

export async function createQrisCharge(
  order: { id: string; amount: number; product: string; kind?: string },
  settings: SumopodSettings,
): Promise<ChargeResult> {
  const payload = buildChargePayload(order, settings);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(`${settings.baseUrl}${settings.paymentPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`,
        "X-Merchant-Id": settings.merchantId,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    const text = await response.text();
    let parsed: unknown = undefined;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      parsed = { raw: text };
    }

    if (!response.ok) {
      return {
        ok: false,
        raw: parsed,
        error: `Sumopod menolak permintaan (HTTP ${response.status}): ${text.replace(/\s+/g, " ").slice(0, 220)}`,
      };
    }

    const envelope = (parsed ?? {}) as Record<string, unknown>;
    const data =
      envelope.data && typeof envelope.data === "object"
        ? (envelope.data as Record<string, unknown>)
        : envelope;

    const qrString = pickString(data, ["qr_string", "qrString", "qris_payload", "qr_code", "qrCode", "payload"]);
    const qrUrl = pickString(data, ["qr_url", "qrUrl", "payment_url", "paymentUrl", "checkout_url", "checkoutUrl"]);
    const providerRef = pickString(data, ["id", "transaction_id", "transactionId", "invoice_id", "reference_id", "referenceId"]);

    return { ok: true, qrString, qrUrl, providerRef, raw: parsed };
  } catch (error) {
    const err = error as Error;
    return {
      ok: false,
      error:
        err.name === "AbortError"
          ? "Sumopod timeout — tidak merespons dalam 20 detik."
          : `Tidak bisa menghubungi Sumopod: ${err.message}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/** Verifikasi HMAC-SHA256 signature webhook (header x-sumopod-signature). */
export function verifyWebhookSignature(rawBody: string, signature: string | null): { ok: boolean; reason?: string } {
  const settings = sumopodSettings();
  if (!settings.webhookSecret) {
    return { ok: false, reason: "SUMOPOD_WEBHOOK_SECRET belum dikonfigurasi." };
  }
  if (!signature) {
    return { ok: false, reason: "Header signature tidak ditemukan." };
  }

  const provided = signature.replace(/^sha256=/i, "").trim();
  const expected = createHmac("sha256", settings.webhookSecret).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return { ok: false, reason: "Signature tidak cocok." };

  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "Signature tidak cocok." };
}

export function normalizePaymentStatus(value: unknown): OrderStatus | null {
  if (typeof value !== "string") return null;
  const status = value.trim().toUpperCase();

  if (["PAID", "SETTLEMENT", "SETTLED", "SUCCESS", "SUCCEEDED", "COMPLETED", "CAPTURED", "PAYMENT_SUCCESS"].includes(status)) {
    return "PAID";
  }
  if (["EXPIRED", "TIMEOUT"].includes(status)) return "EXPIRED";
  if (["FAILED", "FAILURE", "CANCELLED", "CANCELED", "DENIED", "REFUNDED"].includes(status)) return "FAILED";
  if (["PENDING", "WAITING", "WAITING_PAYMENT", "CREATED", "PROCESSING", "UNPAID"].includes(status)) return "PENDING";
  return null;
}

function walk(payload: unknown, depth = 0): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object" || depth > 4) return [];
  const record = payload as Record<string, unknown>;
  const children = Object.values(record)
    .filter((value) => value && typeof value === "object")
    .flatMap((value) => walk(value, depth + 1));
  return [record, ...children];
}

export function extractOrderId(payload: unknown): string | null {
  for (const record of walk(payload)) {
    for (const key of ["external_id", "reference_id", "order_id", "orderId", "reference", "merchant_ref"]) {
      const value = record[key];
      if (typeof value === "string" && value.startsWith("SP-")) return value;
    }
  }
  return null;
}

export function extractPaymentStatus(payload: unknown): OrderStatus | null {
  for (const record of walk(payload)) {
    for (const key of ["status", "transaction_status", "payment_status", "state"]) {
      const normalized = normalizePaymentStatus(record[key]);
      if (normalized) return normalized;
    }
  }
  return null;
}

/** Ambil status transaksi langsung dari Sumopod (dipakai endpoint /api/payment/status). */
export async function fetchRemoteStatus(
  order: { id: string; providerRef?: string },
  settings: SumopodSettings,
): Promise<{ status: OrderStatus | null; raw?: unknown; error?: string }> {
  const target = order.providerRef || order.id;
  const url = `${settings.baseUrl}${settings.paymentPath}/${encodeURIComponent(target)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        "X-Merchant-Id": settings.merchantId,
      },
      signal: controller.signal,
      cache: "no-store",
    });

    const text = await response.text();
    let parsed: unknown = undefined;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      parsed = { raw: text };
    }

    if (!response.ok) {
      return { status: null, raw: parsed, error: `HTTP ${response.status}` };
    }

    return { status: extractPaymentStatus(parsed), raw: parsed };
  } catch (error) {
    const err = error as Error;
    return { status: null, error: err.name === "AbortError" ? "timeout" : err.message };
  } finally {
    clearTimeout(timeout);
  }
}
