import type { Order } from "./store";
import type { OrderView } from "./types";
import { sumopodSettings, type SumopodSettings } from "./sumopod";

export function orderView(order: Order): OrderView {
  return {
    id: order.id,
    product: order.product,
    kind: order.kind,
    amount: order.amount,
    status: order.status,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    qrString: order.qrString,
    qrUrl: order.qrUrl,
    providerRef: order.providerRef,
    provider: order.provider,
  };
}

export function demoAllowed(settings: SumopodSettings = sumopodSettings()): boolean {
  if (!settings.configured) return true;
  return (process.env.ALLOW_PAYMENT_SIMULATION || "").trim().toLowerCase() === "true";
}

export function missingSumopodFields(settings: SumopodSettings = sumopodSettings()): string[] {
  const missing: string[] = [];
  if (!settings.apiKey) missing.push("SUMOPOD_API_KEY");
  if (!settings.merchantId) missing.push("SUMOPOD_MERCHANT_ID");
  if (!settings.webhookSecret) missing.push("SUMOPOD_WEBHOOK_SECRET");
  return missing;
}

export const PAYMENT_SETUP_STEPS = [
  "Salin .env.example menjadi .env.local.",
  "Isi SUMOPOD_API_KEY dan SUMOPOD_MERCHANT_ID dari dashboard Sumopod.",
  "Isi SUMOPOD_WEBHOOK_SECRET, lalu daftarkan URL webhook: {APP_URL}/api/webhook/sumopod.",
  "Restart `npm run dev` agar variabel lingkungan terbaca.",
  "Tanpa kredensial, halaman ini menampilkan payload transaksi dan tombol simulasi PAID.",
];
