import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Order } from "./store";

export interface DokuSettings {
  clientId: string;
  secretKey: string;
  baseUrl: string;
  paymentPath: string;
  appUrl: string;
  configured: boolean;
}

export function dokuSettings(): DokuSettings {
  const clientId = (process.env.DOKU_CLIENT_ID || "").trim();
  const secretKey = (process.env.DOKU_SECRET_KEY || "").trim();
  const isProd = (process.env.DOKU_ENV || "").trim().toLowerCase() === "production";
  const baseUrl = (
    process.env.DOKU_BASE_URL ||
    (isProd ? "https://api.doku.com" : "https://api-sandbox.doku.com")
  ).replace(/\/+$/, "");
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "https://esaid.id"
  ).replace(/\/+$/, "");

  return {
    clientId,
    secretKey,
    baseUrl,
    paymentPath: "/checkout/v1/payment",
    appUrl,
    configured: Boolean(clientId && secretKey),
  };
}

export function computeDigest(rawBody: string): string {
  return createHash("sha256").update(rawBody, "utf8").digest("base64");
}

export function computeSignature(params: {
  clientId: string;
  requestId: string;
  requestTimestamp: string;
  requestTarget: string;
  digest: string;
  secretKey: string;
}): string {
  const component = [
    `Client-Id:${params.clientId}`,
    `Request-Id:${params.requestId}`,
    `Request-Timestamp:${params.requestTimestamp}`,
    `Request-Target:${params.requestTarget}`,
    `Digest:${params.digest}`,
  ].join("\n");

  const hmac = createHmac("sha256", params.secretKey).update(component, "utf8").digest("base64");
  return `HMACSHA256=${hmac}`;
}

export function verifyDokuSignature(params: {
  headers: Headers;
  rawBody: string;
  requestTarget: string;
  settings?: DokuSettings;
}): boolean {
  const settings = params.settings ?? dokuSettings();
  if (!settings.secretKey) return false;

  const clientId = params.headers.get("client-id") ?? "";
  const requestId = params.headers.get("request-id") ?? "";
  const requestTimestamp = params.headers.get("request-timestamp") ?? "";
  const signature = params.headers.get("signature") ?? "";
  if (!clientId || !requestId || !requestTimestamp || !signature) return false;

  const expected = computeSignature({
    clientId,
    requestId,
    requestTimestamp,
    requestTarget: params.requestTarget,
    digest: computeDigest(params.rawBody),
    secretKey: settings.secretKey,
  });

  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function createDokuCheckout(
  order: Order,
  settings: DokuSettings = dokuSettings(),
): Promise<
  | { ok: true; paymentUrl?: string; providerRef?: string; raw?: unknown }
  | { ok: false; error: string }
> {
  const requestId = randomUUID();
  const requestTimestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const payload = {
    order: {
      amount: Math.round(order.amount),
      invoice_number: order.id,
      callback_url: `${settings.appUrl}/payment/status?orderId=${encodeURIComponent(order.id)}`,
    },
    payment: {
      payment_due_date: 60,
    },
    ...(order.userEmail
      ? {
          customer: {
            email: order.userEmail,
          },
        }
      : {}),
  };

  const rawBody = JSON.stringify(payload);
  const digest = computeDigest(rawBody);
  const signature = computeSignature({
    clientId: settings.clientId,
    requestId,
    requestTimestamp,
    requestTarget: settings.paymentPath,
    digest,
    secretKey: settings.secretKey,
  });

  try {
    const res = await fetch(`${settings.baseUrl}${settings.paymentPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Client-Id": settings.clientId,
        "Request-Id": requestId,
        "Request-Timestamp": requestTimestamp,
        Signature: signature,
      },
      body: rawBody,
    });

    const data = (await res.json().catch(() => ({}))) as {
      response?: {
        payment?: { url?: string; token_id?: string };
        order?: { invoice_number?: string };
      };
      error?: { message?: string };
      message?: string[];
    };

    if (!res.ok) {
      const msg =
        data?.error?.message ||
        (Array.isArray(data?.message) ? data.message.join(", ") : undefined) ||
        `DOKU HTTP ${res.status}`;
      return { ok: false, error: msg };
    }

    const paymentUrl = data?.response?.payment?.url;
    const providerRef =
      data?.response?.payment?.token_id || data?.response?.order?.invoice_number || order.id;

    return { ok: true, paymentUrl, providerRef, raw: data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghubungi DOKU.",
    };
  }
}
