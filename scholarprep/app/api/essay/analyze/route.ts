import { NextResponse } from "next/server";
import { ESSAY_SYSTEM_PROMPT, essayUserPrompt } from "@/lib/prompts";
import { fallbackEssayAnalysis } from "@/lib/fallback";
import { normalizeEssayAnalysis } from "@/lib/normalize";
import { chatCompletion, extractJson, meta, routerConfigured, RouterError } from "@/lib/router";
import { readEssayRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  if (routerConfigured()) {
    try {
      const { text, model } = await chatCompletion(
        [
          { role: "system", content: ESSAY_SYSTEM_PROMPT },
          { role: "user", content: essayUserPrompt(essay) },
        ],
        { temperature: 0.35, maxTokens: 3000, json: true },
      );

      const analysis = normalizeEssayAnalysis(extractJson<unknown>(text), essay, meta("router", model, startedAt));
      return NextResponse.json({ ok: true, analysis });
    } catch (error) {
      const reason = error instanceof RouterError ? error.message : (error as Error).message;
      const analysis = fallbackEssayAnalysis(
        essay,
        `Hasil dibuat oleh mesin penilaian standar.`,
      );
      analysis.meta.latencyMs = Date.now() - startedAt;

      return NextResponse.json({ ok: true, analysis, warning: reason });
    }
  }

  const analysis = fallbackEssayAnalysis(essay);
  analysis.meta.latencyMs = Date.now() - startedAt;

  return NextResponse.json({
    ok: true,
    analysis,
    warning: "Analisis dibuat dengan mesin penilaian standar.",
  });
}
