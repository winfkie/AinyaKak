import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { askPanelist, sessionView } from "@/lib/interview";
import { consumeInterviewCredit, createSession, getQuota, quotaActive, saveSession } from "@/lib/store";
import { readInterviewSetup } from "@/lib/validate";
import { routerConfigured, routerInfo } from "@/lib/router";
import { getAuthUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cegah dua sesi tercipta beruntun dari klik ganda. */
const recentStarts = new Map<string, number>();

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

  const user = await getAuthUser();
  const key = user?.id ?? "guest";
  const last = recentStarts.get(key) ?? 0;
  if (Date.now() - last < 4_000) {
    return NextResponse.json(
      { ok: false, code: "DUPLICATE", error: "Sesi baru saja dimulai. Tunggu sebentar." },
      { status: 429 },
    );
  }
  recentStarts.set(key, Date.now());

  const jar = await cookies();
  const guestId = user ? undefined : jar.get("sp_gid")?.value;

  const unlocked = user ? await consumeInterviewCredit(user.id) : false;
  const session = await createSession({
    ...parsed.value,
    userId: user?.id,
    userEmail: user?.email,
    guestId,
    unlocked,
  });
  const panelist = await askPanelist(session, 0);

  session.turns.push({
    role: "panelist",
    content: panelist.text,
    focus: panelist.focus,
    at: new Date().toISOString(),
  });
  session.questionsAsked = 1;
  await saveSession(session);

  const quota = user ? await getQuota(user.id, user.email) : null;

  return NextResponse.json({
    ok: true,
    session: sessionView(session),
    message: panelist.text,
    focus: panelist.focus,
    engine: panelist.engine,
    router: routerInfo(),
    quota: quota
      ? {
          plan: quotaActive(quota) ? "sprint" : "free",
          essayCredits: quota.essayCredits,
          interviewCredits: quota.interviewCredits,
          expiresAt: quota.expiresAt,
          freeEssayUsed: quota.freeEssayUsed,
        }
      : null,
    warning: panelist.warning ?? (routerConfigured() ? undefined : "Panelis berjalan pada bank pertanyaan lokal."),
  });
}
