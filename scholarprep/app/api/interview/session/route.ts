import { NextResponse } from "next/server";
import { sessionView } from "@/lib/interview";
import { getSession } from "@/lib/store";
import { getAuthUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const id = (new URL(request.url).searchParams.get("id") || "").trim();
  if (!id) return NextResponse.json({ error: "Parameter id wajib diisi." }, { status: 400 });

  const session = await getSession(id);
  if (!session) return NextResponse.json({ error: "Sesi wawancara tidak ditemukan." }, { status: 404 });

  const user = await getAuthUser();
  if (session.userId && session.userId !== user?.id) {
    return NextResponse.json({ error: "Sesi ini milik akun lain." }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    session: sessionView(session),
    turns: session.turns,
    report: session.unlocked ? session.report ?? null : null,
  });
}
