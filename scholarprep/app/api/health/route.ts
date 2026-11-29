import { NextResponse } from "next/server";
import { routerInfo } from "@/lib/router";
import { sumopodSettings } from "@/lib/sumopod";
import { PRICE_IDR } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const router = routerInfo();
  const sumopod = sumopodSettings();

  return NextResponse.json({
    ok: true,
    app: "ScholarPrep",
    version: "1.0.0",
    router: {
      baseUrl: router.baseUrl,
      model: router.model,
      configured: router.configured,
      mode: router.configured ? "live" : "fallback",
    },
    payment: {
      configured: sumopod.configured,
      webhookConfigured: sumopod.webhookConfigured,
      baseUrl: sumopod.baseUrl,
      webhookPath: "/api/webhook/sumopod",
    },
    price: PRICE_IDR,
    time: new Date().toISOString(),
  });
}
