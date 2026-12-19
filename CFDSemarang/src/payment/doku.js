/* DOKU Checkout (non-SNAP) helper.
 * Spec: https://developers.doku.com/accept-payments/doku-checkout
 * Signature: HMAC-SHA256(secretKey, "Client-Id:..\nRequest-Id:..\nRequest-Timestamp:..\nRequest-Target:..\nDigest:..")
 * Digest: base64(SHA-256(raw JSON body)).
 */
const SANDBOX_API = "https://api-sandbox.doku.com";
const LIVE_API = "https://api.doku.com";
const CHECKOUT_PATH = "/checkout/v1/payment";

export function dokuMode(env) {
  return String(env.DOKU_MODE || "sandbox").toLowerCase() === "live" ? "live" : "sandbox";
}

export function dokuBase(env) {
  const configured = String(env.DOKU_BASE_URL || "").trim();
  if (configured) {
    if (!/^https:\/\//i.test(configured)) throw new Error("DOKU_BASE_URL harus HTTPS");
    return configured.replace(/\/+$/, "");
  }
  return dokuMode(env) === "live" ? LIVE_API : SANDBOX_API;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function safeMessage(data, status) {
  const messages = data && (data.error_messages || data.message);
  const msg = Array.isArray(messages) ? messages.join("; ") : String(messages || data.error || data.detail || "").trim();
  return msg ? msg.slice(0, 200) : `DOKU ${status}`;
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function sha256Base64(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toBase64(new Uint8Array(digest));
}

async function hmacBase64(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toBase64(new Uint8Array(sig));
}

function timingSafeEqualText(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

function utcTimestamp() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

async function signatureFor({ clientId, requestId, timestamp, target, digest, secretKey }) {
  const raw = [
    `Client-Id:${clientId}`,
    `Request-Id:${requestId}`,
    `Request-Timestamp:${timestamp}`,
    `Request-Target:${target}`,
    `Digest:${digest}`,
  ].join("\n");
  return "HMACSHA256=" + (await hmacBase64(secretKey, raw));
}

export async function createDokuPayment(env, { orderId, amount, successUrl, cancelUrl, paymentMethodTypes }) {
  const clientId = String(env.DOKU_CLIENT_ID || "").trim();
  const secretKey = String(env.DOKU_SECRET_KEY || "").trim();
  if (!clientId) throw new Error("DOKU_CLIENT_ID belum diset");
  if (!secretKey) throw new Error("DOKU_SECRET_KEY belum diset");
  const methods = Array.isArray(paymentMethodTypes) && paymentMethodTypes.length
    ? paymentMethodTypes.map(String)
    : ["QRIS"];

  const requestId = crypto.randomUUID();
  const timestamp = utcTimestamp();
  const body = {
    order: {
      amount: num(amount),
      invoice_number: orderId,
      callback_url: successUrl || "",
      callback_url_cancel: cancelUrl || "",
      language: "ID",
      auto_redirect: true,
    },
    payment: {
      payment_due_date: 1440, // 24 jam (menit)
      payment_method_types: methods,
    },
  };

  const bodyStr = JSON.stringify(body);
  const digest = await sha256Base64(bodyStr);
  const signature = await signatureFor({
    clientId, requestId, timestamp, target: CHECKOUT_PATH, digest, secretKey,
  });

  let res;
  try {
    res = await fetch(`${dokuBase(env)}${CHECKOUT_PATH}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "Client-Id": clientId,
        "Request-Id": requestId,
        "Request-Timestamp": timestamp,
        Signature: signature,
      },
      body: bodyStr,
    });
  } catch (e) {
    throw new Error("Gagal menghubungi DOKU: " + (e && e.message ? e.message : String(e)));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(safeMessage(data, res.status));

  const payment = (data.response && data.response.payment) || {};
  const order = (data.response && data.response.order) || {};
  const paymentUrl = String(payment.url || "").trim();
  if (!paymentUrl) throw new Error("DOKU tidak mengembalikan payment url");

  return {
    paymentId: String(payment.token_id || "").trim(),
    paymentUrl,
    qrCodeUrl: "",
    amount: num(order.amount || amount),
    fee: 0,
    netAmount: num(order.amount || amount),
    status: "pending",
    expiresAt: payment.expired_date || null, // yyyyMMddHHmmss (WIB)
    raw: data,
  };
}

export async function verifyDokuWebhook(request, env, rawBody) {
  const clientId = String(env.DOKU_CLIENT_ID || "").trim();
  const secretKey = String(env.DOKU_SECRET_KEY || "").trim();
  if (!clientId || !secretKey) throw new Error("Kredensial DOKU belum diset");

  const headerClient = String(request.headers.get("client-id") || "").trim();
  const requestId = String(request.headers.get("request-id") || "").trim();
  const timestamp = String(request.headers.get("request-timestamp") || "").trim();
  const signature = String(request.headers.get("signature") || "").trim();

  if (!requestId || !timestamp || !signature) throw new Error("Header notifikasi DOKU tidak lengkap");
  if (headerClient && !timingSafeEqualText(headerClient, clientId)) throw new Error("Client-Id tidak cocok");

  // Retry notifikasi DOKU bisa datang terlambat; dedupe Request-Id mencegah replay.
  const ts = Date.parse(timestamp);
  if (Number.isFinite(ts)) {
    const age = Date.now() - ts;
    if (age > 24 * 60 * 60 * 1000 || age < -10 * 60 * 1000) throw new Error("Webhook terlalu lama");
  }

  const target = new URL(request.url).pathname;
  const digest = await sha256Base64(rawBody);
  const expected = await signatureFor({
    clientId, requestId, timestamp, target, digest, secretKey,
  });

  if (!timingSafeEqualText(expected, signature)) throw new Error("Signature DOKU tidak cocok");

  return { method: "signature", eventId: requestId };
}

export function normalizeDokuEvent(payload) {
  const order = (payload && payload.order) || {};
  const trx = (payload && payload.transaction) || {};
  const statusRaw = String(trx.status || payload.status || "").toLowerCase();

  let status = null;
  if (["success", "settled", "paid", "completed"].includes(statusRaw)) status = "paid";
  else if (["failed", "cancelled", "canceled", "denied", "voided", "refunded"].includes(statusRaw)) status = "cancelled";
  else if (statusRaw === "expired") status = "expired";
  else if (statusRaw === "pending") status = "pending";

  return {
    eventId: "", // diisi dari header Request-Id yang terverifikasi
    eventType: statusRaw ? `payment.${statusRaw}` : "",
    orderId: String(order.invoice_number || "").trim(),
    paymentId: String(
      (payload.payment && payload.payment.merchant_unique_reference) ||
      (payload.emoney_payment && payload.emoney_payment.approval_code) ||
      (payload.card_payment && payload.card_payment.approval_code) || ""
    ).trim(),
    amount: num(order.amount),
    fee: 0,
    netAmount: 0,
    paidAt: trx.date || null,
    settledAt: null,
    status,
    statusRaw,
  };
}
