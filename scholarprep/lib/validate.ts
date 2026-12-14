import { ESSAY_TYPES, MAX_WORDS, MIN_ESSAY_CHARS, MIN_WORDS, SCHOLARSHIPS } from "./types";
import type { EssayRequest, EssayType, InterviewSetup, Scholarship } from "./types";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function scholarshipOf(value: unknown): Scholarship {
  const raw = text(value);
  const match = SCHOLARSHIPS.find((item) => item.toLowerCase() === raw.toLowerCase());
  return match ?? "LPDP";
}

function essayTypeOf(value: unknown): EssayType {
  const raw = text(value);
  const match = ESSAY_TYPES.find((item) => item.toLowerCase() === raw.toLowerCase());
  return match ?? "Motivation Letter";
}

export function readEssayRequest(body: unknown): Parsed<EssayRequest> {
  const input = record(body);
  const essay = text(input.text);

  if (essay.length < MIN_ESSAY_CHARS) {
    return {
      ok: false,
      error: `Teks esai terlalu pendek (${essay.length} karakter). Minimal ${MIN_ESSAY_CHARS} karakter agar analisis bermakna.`,
    };
  }

  const words = essay ? essay.split(/\s+/).length : 0;
  if (words < MIN_WORDS) {
    return {
      ok: false,
      error: `Esai baru ${words} kata. Minimal ${MIN_WORDS} kata agar penilaian bermakna.`,
    };
  }
  if (words > MAX_WORDS) {
    return {
      ok: false,
      error: `Esai ${words} kata. Maksimal ${MAX_WORDS} kata — ringkas bagian yang tidak menambah bukti.`,
    };
  }

  return {
    ok: true,
    value: {
      scholarship: scholarshipOf(input.scholarship),
      essayType: essayTypeOf(input.essayType),
      text: essay,
    },
  };
}

export function readInterviewSetup(body: unknown): Parsed<InterviewSetup> {
  const input = record(body);
  const major = text(input.major);
  const background = text(input.background);

  if (major.length < 3) {
    return { ok: false, error: "Jurusan tujuan wajib diisi (minimal 3 karakter)." };
  }

  if (background.length < 30) {
    return {
      ok: false,
      error: "Ringkasan esai/CV terlalu pendek. Tulis minimal 30 karakter agar panelis punya konteks.",
    };
  }

  return {
    ok: true,
    value: {
      scholarship: scholarshipOf(input.scholarship),
      major: major.slice(0, 160),
      background: background.slice(0, 4000),
    },
  };
}
