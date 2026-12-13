import { clamp, truncate } from "./text";
import type {
  EngineMeta,
  EssayAnalysis,
  EssayRequest,
  InterviewCriterion,
  InterviewReport,
  ParagraphNote,
  ScoreDimension,
} from "./types";

const DIMENSION_LABELS = [
  "Struktur & Alur",
  "Kedalaman Argumen",
  "Relevansi Beasiswa",
  "Gaya & Kejelasan",
  "Dampak & Kontribusi",
];

const CRITERION_LABELS = [
  "Kejelasan Motivasi",
  "Relevansi Tujuan",
  "Kedalaman Bukti",
  "Rencana Kontribusi",
  "Komunikasi & Ketahanan",
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return fallback;
}

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace("%", "").trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asStringList(value: unknown, fallback: string[], max = 3): string[] {
  const items = asArray(value)
    .map((item) => asString(item))
    .filter((item) => item.length > 0)
    .slice(0, max);
  while (items.length < fallback.length) {
    items.push(fallback[items.length]);
  }
  return items;
}

export function bandForScore(score: number): string {
  if (score >= 85) return "Sangat kompetitif";
  if (score >= 75) return "Kompetitif";
  if (score >= 65) return "Cukup, perlu perbaikan";
  if (score >= 55) return "Berisiko gugur";
  return "Perlu ditulis ulang";
}

function normalizeSeverity(value: unknown): ParagraphNote["severity"] {
  const raw = asString(value).toLowerCase();
  if (raw === "tinggi" || raw === "high" || raw === "major") return "tinggi";
  if (raw === "rendah" || raw === "low" || raw === "minor") return "rendah";
  return "sedang";
}

function normalizeParagraphNotes(value: unknown): ParagraphNote[] {
  const notes = asArray(value)
    .map((item, index) => {
      const record = asRecord(item);
      if (!record) return null;
      const weakness = asString(record.weakness, "Klaim di paragraf ini belum ditopang bukti konkret.");
      const suggestion = asString(record.suggestion, "Tambahkan satu contoh atau angka yang bisa diverifikasi panelis.");
      if (!weakness && !suggestion) return null;
      return {
        paragraph: clamp(Math.round(asNumber(record.paragraph, index + 1)), 1, 40),
        excerpt: truncate(asString(record.excerpt, ""), 140),
        severity: normalizeSeverity(record.severity),
        weakness,
        suggestion,
      } satisfies ParagraphNote;
    })
    .filter((note): note is ParagraphNote => note !== null)
    .slice(0, 6);

  if (notes.length > 0) return notes;

  return [
    {
      paragraph: 1,
      excerpt: "",
      severity: "sedang",
      weakness: "Model tidak mengembalikan catatan per paragraf yang bisa dipakai.",
      suggestion: "Coba nilai ulang esai, atau periksa struktur paragraf (satu ide per paragraf).",
    },
  ];
}

export function normalizeEssayAnalysis(
  raw: unknown,
  req: EssayRequest,
  meta: EngineMeta,
): EssayAnalysis {
  const record = asRecord(raw) ?? {};
  const score = clamp(Math.round(asNumber(record.score, 64)), 0, 100);

  const breakdownRaw = asArray(record.breakdown);
  const breakdown: ScoreDimension[] = DIMENSION_LABELS.map((label, index) => {
    const match =
      breakdownRaw
        .map((item) => asRecord(item))
        .find((item) => item && asString(item.label).toLowerCase() === label.toLowerCase()) ??
      asRecord(breakdownRaw[index]);

    return {
      label,
      score: clamp(Math.round(asNumber(match?.score, score)), 0, 100),
      note: asString(match?.note, "Belum ada catatan untuk dimensi ini."),
    };
  });

  const summaryRaw = asArray(record.summary).map((item) => asString(item)).filter(Boolean);
  const summary: [string, string] = [
    summaryRaw[0] ?? `Esai ${req.essayType} ini punya arah yang jelas, tetapi bukti pendukungnya masih perlu dipertajam.`,
    summaryRaw[1] ?? `Risiko utama: koneksi ke kriteria ${req.scholarship} belum terbaca eksplisit.`,
  ];

  const rewriteRecord = asRecord(record.rewrite) ?? {};
  const rewriteParagraphs = asArray(rewriteRecord.paragraphs)
    .map((item) => asString(item))
    .filter((item) => item.length > 0)
    .slice(0, 6);

  return {
    score,
    band: asString(record.band, bandForScore(score)),
    headline: asString(record.headline, "Hasil penilaian esai."),
    summary,
    breakdown,
    paragraphNotes: normalizeParagraphNotes(record.paragraphNotes),
    strengths: asStringList(record.strengths, [
      "Motivasi utama terbaca sejak paragraf pertama.",
      "Struktur esai cukup mudah diikuti.",
      "Sudut pandang personal terasa konsisten.",
    ]),
    risks: asStringList(record.risks, [
      "Bukti kuantitatif masih minim.",
      "Rencana kontribusi belum terukur.",
      "Koneksi ke nilai beasiswa masih umum.",
    ]),
    rewrite: {
      title: asString(rewriteRecord.title, `Draf perbaikan — ${req.essayType} ${req.scholarship}`),
      paragraphs:
        rewriteParagraphs.length > 0
          ? rewriteParagraphs
          : [
              "Model tidak mengembalikan draf rewrite yang valid. Gunakan catatan per paragraf di atas sebagai panduan revisi, lalu nilai ulang esaimu.",
            ],
      closingNote: asString(
        rewriteRecord.closingNote,
        "Verifikasi semua data dan placeholder sebelum esai dipakai.",
      ),
    },
    meta,
  };
}

export function normalizeInterviewReport(raw: unknown, meta: EngineMeta): InterviewReport {
  const record = asRecord(raw) ?? {};
  const overallScore = clamp(Math.round(asNumber(record.overallScore ?? record.score, 66)), 0, 100);
  const criteriaRaw = asArray(record.criteria);

  const criteria: InterviewCriterion[] = CRITERION_LABELS.map((label, index) => {
    const match =
      criteriaRaw
        .map((item) => asRecord(item))
        .find((item) => item && asString(item.label).toLowerCase() === label.toLowerCase()) ??
      asRecord(criteriaRaw[index]);

    return {
      label,
      score: clamp(Math.round(asNumber(match?.score, overallScore)), 0, 100),
      note: asString(match?.note, "Belum ada catatan untuk kriteria ini."),
    };
  });

  return {
    overallScore,
    verdict: asString(
      record.verdict,
      overallScore >= 75 ? "Kandidat kompetitif dengan catatan perbaikan kecil." : "Perlu penguatan bukti dan struktur jawaban.",
    ),
    criteria,
    strengths: asStringList(record.strengths, [
      "Kamu menjawab tanpa bertele-tele.",
      "Fokus pada bidang studi terjaga.",
      "Ada kesadaran akan kekurangan diri.",
    ]),
    gaps: asStringList(record.gaps, [
      "Belum ada angka capaian yang disebut.",
      "Rencana pascastudi belum spesifik.",
      "Contoh kegagalan belum diikuti perubahan perilaku.",
    ]),
    nextSteps: asStringList(record.nextSteps, [
      "Siapkan tiga cerita STAR dengan angka di bagian Result.",
      "Latih jawaban 60-90 detik dan rekam.",
      "Tulis rencana dua tahun pascastudi dengan target terukur.",
    ]),
    sampleAnswer: asString(record.sampleAnswer, "Model tidak mengembalikan contoh jawaban."),
    meta,
  };
}
