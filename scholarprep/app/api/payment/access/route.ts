import { NextResponse } from "next/server";
import { listOrdersForUser } from "@/lib/store";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getAuthUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY = { ok: true, signedIn: false, essay: false, interview: false, interviewToken: null };

/** Status akses premium milik user yang sedang login. */
export async function GET(request: Request) {
  if (!supabaseConfigured()) {
    return NextResponse.json(EMPTY);
  }

  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json(EMPTY);
  }

  const paid = listOrdersForUser(user.id)
    .filter((order) => order.status === "PAID")
    .sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt));

  const sessionId = new URL(request.url).searchParams.get("sessionId");
  const interviewOrder =
    paid.find((order) => order.product === "interview" && (!sessionId || order.sessionId === sessionId)) ??
    paid.find((order) => order.product === "interview");

  return NextResponse.json({
    ok: true,
    signedIn: true,
    essay: paid.some((order) => order.product === "essay"),
    interview: Boolean(interviewOrder),
    interviewToken: interviewOrder?.unlockToken ?? null,
  });
}
