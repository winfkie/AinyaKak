import { NextResponse } from "next/server";
import { buildAccount } from "@/lib/account-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await buildAccount(), {
    headers: { "cache-control": "no-store" },
  });
}
