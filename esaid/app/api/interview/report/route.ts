import { NextResponse } from "next/server";
import { applyUnlockToken, buildReport, sessionView } from "@/lib/interview";
import { getSession, saveSession } from "@/lib/store";
import { TOTAL_INTERVIEW_QUESTIONS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body request harus JSON valid." }, { status: 400 });
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const unlockToken = typeof body.unlockToken === "string" ? body.unlockToken : undefined;

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId wajib diisi." }, { status: 400 });
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
  }

  await applyUnlockToken(session, unlockToken);

  if (!session.unlocked) {
    return NextResponse.json(
      {
        error: "Sesi belum terbuka. Selesaikan pembayaran terlebih dahulu.",
        paywall: { product: "interview" },
      },
      { status: 402 },
    );
  }

  if (session.questionsAsked < TOTAL_INTERVIEW_QUESTIONS && !session.report) {
    return NextResponse.json(
      { error: `Laporan penilaian baru tersedia setelah ${TOTAL_INTERVIEW_QUESTIONS} pertanyaan selesai.` },
      { status: 409 },
    );
  }

  const report = await buildReport(session);
  session.finished = true;
  await saveSession(session);

  return NextResponse.json({ ok: true, report, session: sessionView(session) });
}
