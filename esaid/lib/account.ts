export interface QuotaView {
  plan: "free" | "sprint";
  essayCredits: number;
  interviewCredits: number;
  expiresAt?: string;
  freeEssayUsed: boolean;
}

export interface AccountEssay {
  id: string;
  scholarship: string;
  essayType: string;
  wordCount: number;
  score: number;
  band: string;
  createdAt: string;
  unlocked: boolean;
}

export interface AccountInterview {
  id: string;
  scholarship: string;
  major: string;
  questionsAsked: number;
  finished: boolean;
  unlocked: boolean;
  score: number | null;
  createdAt: string;
}

export interface AccountResponse {
  ok: boolean;
  signedIn: boolean;
  user: { name: string; email: string } | null;
  quota: QuotaView;
  essays: AccountEssay[];
  interviews: AccountInterview[];
}

export const ACCOUNT_EVENT = "esaid:account";
export const UPGRADE_EVENT = "esaid:upgrade";

/** Buka modal paket dari komponen mana pun tanpa navigasi ulang halaman. */
export function openUpgrade(intent: "session" | "sprint" | "essay" | "interview" = "sprint"): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<string>(UPGRADE_EVENT, { detail: intent }));
  }
}

export function notifyAccountChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ACCOUNT_EVENT));
}

export function rupiah(value: number): string {
  return `Rp${value.toLocaleString("id-ID")}`;
}

export function shortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}
