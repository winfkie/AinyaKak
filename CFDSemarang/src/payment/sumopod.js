const SANDBOX_BASE = "https://api-pay-sandbox.sumopod.com/api/v1";

export function sumopodMode(env) {
  return String(env.SUMOPOD_MODE || "sandbox").toLowerCase() === "live" ? "live" : "sandbox";
}

export function sumopodBase(env) {
  const configured = String(env.SUMOPOD_BASE_URL || "").trim();
  if (configured) {
    if (!/^https:\/\//i.test(configured)) throw new Error("SUMOPOD_BASE_URL harus HTTPS");
    return configured.replace(/\/+$/, "");
  }
  if (sumopodMode(env) === "live") {
    throw new Error("SUMOPOD_BASE_URL wajib diisi untuk mode Live");
  }
  return SANDBOX_BASE;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function safeMessage(data, status) {
  const msg = String(data && (data.message || data.error || data.detail) || "").trim();
  return msg ? msg.slice(0, 200) : `Sumo Pod ${status}`;
}

async function timingSafeEqualText(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function createSumoPodPayment(env, { orderId, amount, successUrl, cancelUrl }) {
  if (!env.SUMOPOD_API_KEY) throw new Error("SUMOPOD_API_KEY belum diset");
  const body = {
    order_id: orderId,
    amount: num(amount),
    currency: "IDR",
    payment_method_type_code: "QRIS",
    expires_in_hours: 24,
  };
  if (successUrl) body.success_return_url = successUrl;
  if (cancelUrl) body.cancel_return_url = cancelUrl;

  let res;
  try {
    res = await fetch(`${sumopodBase(env)}/payments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "x-api-key": env.SUMOPOD_API_KEY,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new Error("Gagal menghubungi Sumo Pod: " + (e && e.message ? e.message : String(e)));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(safeMessage(data, res.status));

  const paymentUrl = String(data.payment_link_url || data.payment_link || "").trim();
  if (!paymentUrl) throw new Error("Sumo Pod tidak mengembalikan payment_link_url");

  return {
    paymentId: String(data.payment_id || data.id || "").trim(),
    paymentUrl,
    qrCodeUrl: String(data.qr_code_url || "").trim(),
    amount: num(data.amount || amount),
    fee: num(data.fee),
    netAmount: num(data.net_amount || data.netAmount),
    status: String(data.status || "pending").toLowerCase(),
    expiresAt: data.expires_at || null,
    raw: data,
  };
}

export async function verifySumoPodWebhook(request, env, rawBody) {
  const secret = String(env.SUMOPOD_WEBHOOK_SECRET || "").trim();
  const token = String(env.SUMOPOD_WEBHOOK_TOKEN || "").trim();

  if (secret) {
    const id = String(request.headers.get("svix-id") || "").trim();
    const timestamp = String(request.headers.get("svix-timestamp") || "").trim();
    const signatureHeader = String(request.headers.get("svix-signature") || "").trim();
    if (!id || !timestamp || !signatureHeader) {
      throw new Error("Header Svix webhook tidak lengkap");
    }
    const ts = Number(timestamp);
    if (Number.isFinite(ts) && Math.abs(Date.now() / 1000 - ts) > 600) {
      throw new Error("Webhook terlalu lama");
    }

    const encoded = secret.replace(/^whsec_/i, "");
    let keyBytes;
    try {
      const binary = atob(encoded);
      keyBytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    } catch {
      throw new Error("SUMOPOD_WEBHOOK_SECRET bukan base64 yang valid");
    }

    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signed = `${id}.${timestamp}.${rawBody}`;
    const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signed));
    const expected = toBase64(new Uint8Array(digest));

    let valid = false;
    for (const part of signatureHeader.split(/\s+/)) {
      const [version, value] = part.split(",");
      if (version === "v1" && value && (await timingSafeEqualText(expected, value))) {
        valid = true;
        break;
      }
    }
    if (!valid) throw new Error("Signature webhook tidak cocok");
    return { method: "signature", eventId: id };
  }

  if (token) {
    const header = String(request.headers.get("x-webhook-token") || "").trim();
    if (!header || !(await timingSafeEqualText(token, header))) {
      throw new Error("Token webhook tidak cocok");
    }
    return { method: "token", eventId: "" };
  }

  throw new Error("Webhook secret/token belum diset");
}

export function normalizeSumoPodEvent(payload) {
  const data = payload && typeof payload.data === "object" && payload.data ? payload.data : payload || {};
  const type = String(payload.type || payload.event_type || payload.event || data.type || "").toLowerCase();
  const status = String(data.status || payload.status || "").toLowerCase();
  const amount = num(data.amount != null ? data.amount : payload.amount);
  const fee = num(data.fee != null ? data.fee : payload.fee);
  const netAmount = num(data.net_amount != null ? data.net_amount : data.netAmount != null ? data.netAmount : payload.net_amount);

  let statusLabel = null;
  if (type.includes("completed") || ["paid", "completed", "settled", "success"].includes(status)) statusLabel = "paid";
  else if (type.includes("failed") || ["failed", "failure", "cancelled", "canceled", "denied"].includes(status)) statusLabel = "cancelled";
  else if (type.includes("expired") || status === "expired") statusLabel = "expired";
  else if (type.includes("pending") || status === "pending") statusLabel = "pending";

  return {
    eventId: String(payload.event_id || payload.id || data.event_id || "").trim(),
    eventType: String(payload.type || payload.event_type || payload.event || "").trim(),
    orderId: String(data.order_id || payload.order_id || "").trim(),
    paymentId: String(data.payment_id || payload.payment_id || "").trim(),
    amount,
    fee,
    netAmount,
    paidAt: data.paid_at || payload.paid_at || null,
    settledAt: data.settled_at || payload.settled_at || null,
    status: statusLabel,
    statusRaw: status,
  };
}
