import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import {
  getQuota,
  listEssaysForUser,
  listSessionsForUser,
  quotaActive,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FREE = {
  plan: "free" as const,
  essayCredits: 0,
  interviewCredits: 0,
  freeEssayUsed: false,
};

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({
      ok: true,
      signedIn: false,
      user: null,
      quota: FREE,
      essays: [],
      interviews: [],
    });
  }

  const quota = getQuota(user.id, user.email);
  const essays = listEssaysForUser(user.id).map((essay) => ({
    id: essay.id,
    scholarship: essay.scholarship,
    essayType: essay.essayType,
    wordCount: essay.wordCount,
    score: essay.analysis.score,
    band: essay.analysis.band,
    createdAt: essay.createdAt,
    unlocked: essay.unlocked,
  }));
  const interviews = listSessionsForUser(user.id).map((session) => ({
    id: session.id,
    scholarship: session.scholarship,
    major: session.major,
    questionsAsked: session.questionsAsked,
    finished: session.finished,
    unlocked: session.unlocked,
    score: session.report?.overallScore ?? null,
    createdAt: session.createdAt,
  }));

  return NextResponse.json({
    ok: true,
    signedIn: true,
    user: { name: user.name, email: user.email },
    quota: {
      plan: quotaActive(quota) ? "sprint" : "free",
      essayCredits: quota.essayCredits,
      interviewCredits: quota.interviewCredits,
      expiresAt: quota.expiresAt,
      freeEssayUsed: quota.freeEssayUsed,
    },
    essays,
    interviews,
  });
}
