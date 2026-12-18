export const PRICE_SESSION = 15_000;
export const PRICE_SPRINT = 49_000;
export const PRICE_IDR = PRICE_SESSION;

export const SPRINT_DAYS = 30;
export const SPRINT_ESSAY_CREDITS = 10;
export const SPRINT_INTERVIEW_CREDITS = 6;

export const FREE_ESSAY_TRIES = 1;
export const FREE_INTERVIEW_QUESTIONS = 2;
export const TOTAL_INTERVIEW_QUESTIONS = 7;

export const MIN_WORDS = 100;
export const MAX_WORDS = 1_500;
export const MIN_ESSAY_CHARS = 120;
export const MAX_ANSWER_CHARS = 1_000;
export const MAX_BACKGROUND_CHARS = 4_000;

export const SCHOLARSHIPS = [
  "LPDP",
  "IISMA",
  "Chevening",
  "Fulbright",
  "Australia Awards",
  "Erasmus Mundus",
  "Lainnya",
] as const;

export type Scholarship = (typeof SCHOLARSHIPS)[number];

export const ESSAY_TYPES = [
  "Motivation Letter",
  "Personal Statement",
  "Study Plan",
  "Esai Kontribusi",
  "Essay Pengalaman Kepemimpinan",
] as const;

export type EssayType = (typeof ESSAY_TYPES)[number];

export type Engine = "router" | "fallback";

export interface EngineMeta {
  engine: Engine;
  model: string;
  latencyMs: number;
  generatedAt: string;
  note?: string;
}

export interface ScoreDimension {
  label: string;
  score: number;
  note: string;
}

export interface ParagraphNote {
  paragraph: number;
  excerpt: string;
  severity: "rendah" | "sedang" | "tinggi";
  weakness: string;
  suggestion: string;
}

export interface EssayRewrite {
  title: string;
  paragraphs: string[];
  closingNote: string;
}

export interface EssayAnalysis {
  score: number;
  band: string;
  headline: string;
  summary: [string, string];
  breakdown: ScoreDimension[];
  paragraphNotes: ParagraphNote[];
  strengths: string[];
  risks: string[];
  rewrite: EssayRewrite;
  meta: EngineMeta;
}

export interface EssayRequest {
  scholarship: Scholarship;
  essayType: EssayType;
  text: string;
}

export interface InterviewSetup {
  scholarship: Scholarship;
  major: string;
  background: string;
}

export interface InterviewTurn {
  role: "panelist" | "candidate";
  content: string;
  focus?: string;
  at: string;
}

export interface InterviewCriterion {
  label: string;
  score: number;
  note: string;
}

export interface InterviewReport {
  overallScore: number;
  verdict: string;
  criteria: InterviewCriterion[];
  strengths: string[];
  gaps: string[];
  nextSteps: string[];
  sampleAnswer: string;
  meta: EngineMeta;
}

export interface InterviewSessionView {
  id: string;
  scholarship: Scholarship;
  major: string;
  questionsAsked: number;
  freeQuestions: number;
  totalQuestions: number;
  unlocked: boolean;
  finished: boolean;
  locked: boolean;
}

/** Produk berbayar: buka satu sesi, atau paket sprint bulanan. */
export type OrderProduct = "session" | "sprint";
export type SessionKind = "essay" | "interview";
export type OrderStatus = "PENDING" | "PAID" | "EXPIRED" | "FAILED";

export interface OrderView {
  id: string;
  product: OrderProduct;
  kind?: SessionKind;
  amount: number;
  status: OrderStatus;
  createdAt: string;
  paidAt?: string;
  qrString?: string;
  qrUrl?: string;
  providerRef?: string;
  provider: "doku" | "sumopod" | "unconfigured";
}

export interface ApiError {
  error: string;
  detail?: string;
}
