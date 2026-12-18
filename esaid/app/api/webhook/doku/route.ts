import { NextResponse } from "next/server";
import { verifyDokuSignature } from "@/lib/doku";
import { getOrder, markOrderPaid, updateOrder } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WEBHOOK_PATH = "/api/webhook/doku";

export async function POST(request: Request) {
  const rawBody = await request.text();

  const valid = verifyDokuSignature({
    headers: request.headers,
    rawBody,
    requestTarget: WEBHOOK_PATH,
  });

  if (!valid) {
    return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 401 });
  }

  let payload: {
    order?: { invoice_number?: string };
    transaction?: { status?: string };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const invoiceNumber = payload?.order?.invoice_number;
  const txStatus = (payload?.transaction?.status || "").toUpperCase();

  if (!invoiceNumber) {
    return NextResponse.json({ ok: false, error: "Missing invoice_number" }, { status: 400 });
  }

  const order = getOrder(invoiceNumber);
  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  if (txStatus === "SUCCESS") {
    await markOrderPaid(order.id, `doku:${txStatus}`);
  } else if (txStatus) {
    updateOrder(order.id, { lastProviderStatus: `doku:${txStatus}` });
  }

  return NextResponse.json({ ok: true });
}
