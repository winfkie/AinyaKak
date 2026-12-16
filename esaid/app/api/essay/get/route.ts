import { NextResponse } from "next/server";
import { getEssay } from "@/lib/store";
import { getAuthUser } from "@/lib/supabase/server";
import type { EssayAnalysis } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function summaryOnly(analysis: EssayAnalysis): EssayAnalysis {
  return {
    ...analysis,
    paragraphNotes: [],
    strengths: [],
    risks: [],
    rewrite: { title: "", paragraphs: [], closingNote: "" },
  };
}

export async function GET(request: Request) {
  const id = (new URL(request.url).searchParams.get("id") || "").trim();
  if (!id) return NextResponse.json({ error: "Parameter id wajib diisi." }, { status: 400 });

  const record = await getEssay(id);
  if (!record) return NextResponse.json({ error: "Riwayat esai tidak ditemukan." }, { status: 404 });

  const user = await getAuthUser();
  if (record.userId && record.userId !== user?.id) {
    return NextResponse.json({ error: "Riwayat ini milik akun lain." }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    essay: {
      id: record.id,
      scholarship: record.scholarship,
      essayType: record.essayType,
      wordCount: record.wordCount,
      createdAt: record.createdAt,
      unlocked: record.unlocked,
    },
    analysis: record.unlocked ? record.analysis : summaryOnly(record.analysis),
    unlocked: record.unlocked,
  });
}
