import { NextResponse } from "next/server";
import { applyUnlockToken, askPanelist, buildReport, sessionView } from "@/lib/interview";
import { getSession, saveSession } from "@/lib/store";
import { getAuthUser } from "@/lib/supabase/server";
import {
  FREE_INTERVIEW_QUESTIONS,
  MAX_ANSWER_CHARS,
  PRICE_SESSION,
  TOTAL_INTERVIEW_QUESTIONS,
} from "@/lib/types";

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
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const unlockToken = typeof body.unlockToken === "string" ? body.unlockToken : undefined;

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId wajib diisi." }, { status: 400 });
  }
  if (message.length < 2) {
    return NextResponse.json({ error: "Jawaban terlalu pendek." }, { status: 400 });
  }
  if (message.length > MAX_ANSWER_CHARS) {
    return NextResponse.json(
      { error: `Jawaban maksimal ${MAX_ANSWER_CHARS} karakter.` },
      { status: 400 },
    );
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Sesi wawancara tidak ditemukan. Mulai sesi baru." }, { status: 404 });
  }

  const user = await getAuthUser();
  if (session.userId && session.userId !== user?.id) {
    return NextResponse.json({ error: "Sesi ini milik akun lain." }, { status: 403 });
  }

  if (session.finished) {
    return NextResponse.json({ ok: true, done: true, report: session.report, session: sessionView(session) });
  }

  await applyUnlockToken(session, unlockToken);

  if (!session.unlocked && session.questionsAsked >= FREE_INTERVIEW_QUESTIONS) {
    return NextResponse.json({
      ok: true,
      locked: true,
      session: sessionView(session),
      paywall: {
        product: "session",
        kind: "interview",
        price: PRICE_SESSION,
        title: "Sesi gratis sudah habis",
        description: `Kamu sudah menjawab ${FREE_INTERVIEW_QUESTIONS} pertanyaan pertama. Buka sisa sesi untuk melanjutkan.`,
        cta: `Lanjutkan Sesi Penuh (${TOTAL_INTERVIEW_QUESTIONS} Pertanyaan + Laporan Penilaian) — Rp${PRICE_SESSION.toLocaleString("id-ID")}`,
      },
    });
  }

  session.turns.push({ role: "candidate", content: message, at: new Date().toISOString() });

  if (session.questionsAsked >= TOTAL_INTERVIEW_QUESTIONS) {
    const report = await buildReport(session);
    session.finished = true;
    await saveSession(session);
    return NextResponse.json({
      ok: true,
      done: true,
      report,
      session: sessionView(session),
    });
  }

  const panelist = await askPanelist(session, session.questionsAsked);
  session.turns.push({
    role: "panelist",
    content: panelist.text,
    focus: panelist.focus,
    at: new Date().toISOString(),
  });
  session.questionsAsked += 1;
  saveSession(session);

  return NextResponse.json({
    ok: true,
    locked: false,
    done: false,
    message: panelist.text,
    focus: panelist.focus,
    engine: panelist.engine,
    session: sessionView(session),
    warning: panelist.warning,
  });
}
