import { NextResponse } from "next/server";
import { demoAllowed, missingSumopodFields } from "@/lib/payment";
import { getOrder, markOrderPaid, updateOrder } from "@/lib/store";
import { fetchRemoteStatus, sumopodSettings } from "@/lib/sumopod";
import { PRICE_IDR } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = (url.searchParams.get("orderId") || "").trim();

  if (!orderId) {
    return NextResponse.json({ error: "Parameter orderId wajib diisi." }, { status: 400 });
  }

  let order = getOrder(orderId);
  if (!order) {
    return NextResponse.json({ error: `Order ${orderId} tidak ditemukan.` }, { status: 404 });
  }

  const settings = sumopodSettings();
  let remoteChecked = false;
  let remoteError: string | undefined;

  if (settings.configured && order.status === "PENDING") {
    remoteChecked = true;
    const remote = await fetchRemoteStatus(order, settings);
    remoteError = remote.error;

    if (remote.status === "PAID") {
      order = (await markOrderPaid(order.id, "sumopod-status")) ?? order;
    } else if (remote.status) {
      order = updateOrder(order.id, { status: remote.status, lastProviderStatus: remote.status }) ?? order;
    }
  }

  return NextResponse.json({
    ok: true,
    orderId: order.id,
    product: order.product,
    amount: order.amount,
    price: PRICE_IDR,
    status: order.status,
    paid: order.status === "PAID",
    unlockToken: order.status === "PAID" ? order.unlockToken : undefined,
    qrString: order.qrString,
    qrUrl: order.qrUrl,
    configured: settings.configured,
    demoMode: demoAllowed(settings),
    missing: missingSumopodFields(settings),
    remoteChecked,
    remoteError,
    checkedAt: new Date().toISOString(),
  });
}
