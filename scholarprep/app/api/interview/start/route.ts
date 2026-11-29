import { NextResponse } from "next/server";
import { askPanelist, sessionView } from "@/lib/interview";
import { createSession, saveSession } from "@/lib/store";
import { readInterviewSetup } from "@/lib/validate";
import { routerConfigured, routerInfo } from "@/lib/router";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body request harus JSON valid." }, { status: 400 });
  }

  const parsed = readInterviewSetup(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const session = createSession(parsed.value);
  const panelist = await askPanelist(session, 0);

  session.turns.push({
    role: "panelist",
    content: panelist.text,
    focus: panelist.focus,
    at: new Date().toISOString(),
  });
  session.questionsAsked = 1;
  saveSession(session);

  return NextResponse.json({
    ok: true,
    session: sessionView(session),
    message: panelist.text,
    focus: panelist.focus,
    engine: panelist.engine,
    router: routerInfo(),
    warning: panelist.warning ?? (routerConfigured() ? undefined : "Panelis berjalan pada bank pertanyaan lokal."),
  });
}
