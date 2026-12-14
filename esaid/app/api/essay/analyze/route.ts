import { createHash, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ESSAY_SYSTEM_PROMPT, essayUserPrompt } from "@/lib/prompts";
import { fallbackEssayAnalysis } from "@/lib/fallback";
import { normalizeEssayAnalysis } from "@/lib/normalize";
import { chatCompletion, extractJson, meta, routerConfigured, RouterError } from "@/lib/router";
import { readEssayRequest } from "@/lib/validate";
import { getAuthUser } from "@/lib/supabase/server";
import {
  consumeEssayCredit,
  createEssay,
  getQuota,
  markFreeEssayUsed,
  quotaActive,
} from "@/lib/store";
import type { EssayAnalysis } from "@/lib/types";
import type { Quota } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cegah kiriman ganda (double click / retry) untuk esai yang sama. */
const inflight = new Set<string>();

const COOKIE = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

function inflightKey(userId: string | undefined, text: string): string {
  return `${userId ?? "guest"}:${createHash("sha256").update(text).digest("hex").slice(0, 16)}`;
}

function quotaPayload(quota: Quota | null) {
  if (!quota) return { plan: "free" as const, essayCredits: 0, interviewCredits: 0, freeEssayUsed: false };
  return {
    plan: quotaActive(quota) ? ("sprint" as const) : ("free" as const),
    essayCredits: quota.essayCredits,
    interviewCredits: quota.interviewCredits,
    expiresAt: quota.expiresAt,
    freeEssayUsed: quota.freeEssayUsed,
  };
}

/** Versi ringkas untuk pengguna gratis: skor + ringkasan, tanpa detail berbayar. */
function summaryOnly(analysis: EssayAnalysis): EssayAnalysis {
  return {
    ...analysis,
    paragraphNotes: [],
    strengths: [],
    risks: [],
    rewrite: { title: "", paragraphs: [], closingNote: "" },
  };
}

export async function POST(request: Request) {
  const startedAt = Date.now();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body request harus JSON valid." }, { status: 400 });
  }

  const parsed = readEssayRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const essay = parsed.value;
  const words = essay.text.split(/\s+/).length;

  const user = await getAuthUser();

  // Tamu tetap punya satu kesempatan ringkas, dilacak lewat cookie perangkat.
  const jar = await cookies();
  const knownGuest = jar.get("sp_gid")?.value;
  const guestId = knownGuest || randomUUID();
  const ownerKey = user ? user.id : `guest:${guestId}`;

  const quota = await getQuota(ownerKey, user?.email ?? "");
  let unlocked = false;

  if (user && quota.essayCredits > 0) {
    unlocked = await consumeEssayCredit(user.id);
  } else if (!quota.freeEssayUsed) {
    await markFreeEssayUsed(ownerKey);
  } else {
    const res = NextResponse.json(
      {
        ok: false,
        code: "QUOTA_EXHAUSTED",
        error: user
          ? "Kuota evaluasi esai habis. Buka sesi ini atau paket Sprint untuk menilai esai berikutnya."
          : "Kesempatan gratis sudah dipakai. Masuk atau buat akun untuk membuka analisis lengkap.",
        quota: quotaPayload(await getQuota(ownerKey, user?.email ?? "")),
      },
      { status: 402 },
    );
    if (!knownGuest) res.cookies.set("sp_gid", guestId, COOKIE);
    return res;
  }

  const key = inflightKey(user?.id, essay.text);
  if (inflight.has(key)) {
    return NextResponse.json(
      { ok: false, code: "DUPLICATE", error: "Esai ini sedang dinilai. Tunggu hasilnya sebentar." },
      { status: 429 },
    );
  }
  inflight.add(key);

  try {
    let analysis: EssayAnalysis;
    let warning: string | undefined;

    if (routerConfigured()) {
      try {
        const { text, model } = await chatCompletion(
          [
            { role: "system", content: ESSAY_SYSTEM_PROMPT },
            { role: "user", content: essayUserPrompt(essay) },
          ],
          { temperature: 0.35, maxTokens: 2600, json: true },
        );
        analysis = normalizeEssayAnalysis(extractJson<unknown>(text), essay, meta("router", model, startedAt));
      } catch (error) {
        const reason = error instanceof RouterError ? error.message : (error as Error).message;
        analysis = fallbackEssayAnalysis(essay, "Hasil dibuat oleh mesin penilaian standar.");
        analysis.meta.latencyMs = Date.now() - startedAt;
        warning = reason;
      }
    } else {
      analysis = fallbackEssayAnalysis(essay);
      analysis.meta.latencyMs = Date.now() - startedAt;
      warning = "Analisis dibuat dengan mesin penilaian standar.";
    }

    const record = await createEssay({
      userId: user?.id,
      userEmail: user?.email,
      guestId: user ? undefined : guestId,
      scholarship: essay.scholarship,
      essayType: essay.essayType,
      wordCount: words,
      unlocked,
      analysis,
    });

    const res = NextResponse.json({
      ok: true,
      analysis: unlocked ? analysis : summaryOnly(analysis),
      unlocked,
      essayId: record.id,
      signedIn: Boolean(user),
      quota: quotaPayload(await getQuota(ownerKey, user?.email ?? "")),
      warning,
    });
    if (!knownGuest) res.cookies.set("sp_gid", guestId, COOKIE);
    return res;
  } finally {
    inflight.delete(key);
  }
}
