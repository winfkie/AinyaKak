const SANDBOX_BASE = "https://sandbox.ipaymu.com/api/v2";

export function ipaymuMode(env) {
  return String(env.IPAYMU_MODE || "sandbox").toLowerCase() === "live" ? "live" : "sandbox";
}

export function ipaymuBase(env) {
  const configured = String(env.IPAYMU_BASE_URL || "").trim();
  if (configured) {
    if (!/^https:\/\//i.test(configured)) throw new Error("IPAYMU_BASE_URL harus HTTPS");
    return configured.replace(/\/+$/, "");
  }
  if (ipaymuMode(env) === "live") {
    throw new Error("IPAYMU_BASE_URL wajib diisi untuk mode Live");
  }
  return SANDBOX_BASE;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function safeMessage(data, status) {
  const msg = String(data && (data.message || data.error || data.detail) || "").trim();
  return msg ? msg.slice(0, 200) : `iPaymu ${status}`;
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function timingSafeEqualText(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

export async function createIpaymuPayment(env, { orderId, amount, successUrl, cancelUrl }) {
  const va = String(env.IPAYMU_VA || "").trim();
  const apiKey = String(env.IPAYMU_API_KEY || "").trim();
  if (!va) throw new Error("IPAYMU_VA belum diset");
  if (!apiKey) throw new Error("IPAYMU_API_KEY belum diset");

  const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "");
  const body = {
    product: [`Lapak ${orderId}`],
    qty: ["1"],
    price: [String(num(amount))],
    description: `Pemesanan lapak CFD Semarang ${orderId}`,
    returnUrl: successUrl || "",
    notifyUrl: `${new URL(successUrl || "https://cfdsemarang.aidanrn06.workers.dev").origin}/api/ipaymu/webhook`,
    cancelUrl: cancelUrl || "",
  };

  // Build signature string: va + timestamp + JSON body
  const bodyStr = JSON.stringify(body);
  const signString = va + timestamp + bodyStr;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(apiKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signString));
  const signature = toBase64(new Uint8Array(sigBuf));

  let res;
  try {
    res = await fetch(`${ipaymuBase(env)}/payment`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        va: va,
        signature: signature,
        timestamp: timestamp,
      },
      body: bodyStr,
    });
  } catch (e) {
    throw new Error("Gagal menghubungi iPaymu: " + (e && e.message ? e.message : String(e)));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(safeMessage(data, res.status));

  // iPaymu redirect response structure based on documentation
  const paymentUrl = String(data.payment_url || data.url || data.redirect_url || "").trim();
  if (!paymentUrl) throw new Error("iPaymu tidak mengembalikan payment_url");

  return {
    paymentId: String(data.payment_id || data.id || data.trx_id || "").trim(),
    paymentUrl,
    qrCodeUrl: String(data.qr_code_url || data.qr_url || "").trim(),
    amount: num(data.amount || amount),
    fee: num(data.fee || data.admin_fee || 0),
    netAmount: num(data.net_amount || data.net || 0),
    status: String(data.status || "pending").toLowerCase(),
    expiresAt: data.expires_at || data.expired_at || null,
    raw: data,
  };
}

export async function verifyIpaymuWebhook(request, env, rawBody) {
  const apiKey = String(env.IPAYMU_API_KEY || "").trim();
  if (!apiKey) throw new Error("IPAYMU_API_KEY belum diset");

  const va = String(request.headers.get("va") || "").trim();
  const signature = String(request.headers.get("signature") || "").trim();
  const timestamp = String(request.headers.get("timestamp") || "").trim();

  if (!va || !signature || !timestamp) {
    throw new Error("Header iPaymu webhook tidak lengkap");
  }

  // Timestamp freshness: terima hanya dalam ±10 menit
  const ts = Number(timestamp);
  if (Number.isFinite(ts)) {
    const tsDate = new Date(timestamp.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1-$2-$3T$4:$5:$6Z"));
    if (Number.isFinite(tsDate.getTime()) && Math.abs(Date.now() - tsDate.getTime()) > 10 * 60 * 1000) {
      throw new Error("Webhook terlalu lama");
    }
  }

  const signString = va + timestamp + rawBody;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(apiKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signString));
  const expected = toBase64(new Uint8Array(sigBuf));

  if (!timingSafeEqualText(expected, signature)) throw new Error("Signature iPaymu webhook tidak cocok");

  return { method: "signature", eventId: va + "." + timestamp };
}

export function normalizeIpaymuEvent(payload) {
  const data = payload && typeof payload.data === "object" && payload.data ? payload.data : payload || {};
  const type = String(payload.type || payload.event_type || payload.event || data.type || "").toLowerCase();
  const status = String(data.status || payload.status || "").toLowerCase();

  let statusLabel = null;
  if (type.includes("success") || type.includes("paid") || type.includes("completed") ||
      ["paid", "completed", "success", "settled"].includes(status)) statusLabel = "paid";
  else if (type.includes("failed") || type.includes("failure") || type.includes("cancelled") ||
      type.includes("canceled") || type.includes("denied") ||
      ["failed", "failure", "cancelled", "canceled", "denied"].includes(status)) statusLabel = "cancelled";
  else if (type.includes("expired") || status === "expired") statusLabel = "expired";
  else if (type.includes("pending") || status === "pending") statusLabel = "pending";

  return {
    eventId: String(payload.event_id || payload.id || data.event_id || "").trim(),
    eventType: String(payload.type || payload.event_type || payload.event || "").trim(),
    orderId: String(data.order_id || payload.order_id || data.trx_id || payload.trx_id || "").trim(),
    paymentId: String(data.payment_id || payload.payment_id || data.id || payload.id || "").trim(),
    amount: num(data.amount != null ? data.amount : payload.amount),
    fee: num(data.fee != null ? data.fee : payload.fee),
    netAmount: num(data.net_amount != null ? data.net_amount : data.net != null ? data.net : payload.net_amount),
    paidAt: data.paid_at || payload.paid_at || null,
    settledAt: data.settled_at || payload.settled_at || null,
    status: statusLabel,
    statusRaw: status,
  };
}
