import { chatCompletion, extractJson, meta, routerConfigured, RouterError } from "./router";
import { INTERVIEW_SYSTEM_PROMPT, interviewUserPrompt, REPORT_SYSTEM_PROMPT, reportUserPrompt } from "./prompts";
import {
  fallbackFocus,
  fallbackInterviewReport,
  fallbackPanelistReply,
  fallbackQuestion,
} from "./fallback";
import { normalizeInterviewReport } from "./normalize";
import { orderByToken, type InterviewSession, saveSession } from "./store";
import type { InterviewReport, InterviewSessionView, InterviewSetup, InterviewTurn } from "./types";
import { FREE_INTERVIEW_QUESTIONS, TOTAL_INTERVIEW_QUESTIONS } from "./types";

export function sessionSetup(session: InterviewSession): InterviewSetup {
  return {
    scholarship: session.scholarship,
    major: session.major,
    background: session.background,
  };
}

export function sessionView(session: InterviewSession): InterviewSessionView {
  return {
    id: session.id,
    scholarship: session.scholarship,
    major: session.major,
    questionsAsked: session.questionsAsked,
    freeQuestions: FREE_INTERVIEW_QUESTIONS,
    totalQuestions: TOTAL_INTERVIEW_QUESTIONS,
    unlocked: session.unlocked,
    finished: session.finished,
    locked: !session.unlocked && session.questionsAsked >= FREE_INTERVIEW_QUESTIONS,
  };
}

/** Validasi token unlock hasil pembayaran; hanya berlaku untuk sesi yang sama. */
export async function applyUnlockToken(
  session: InterviewSession,
  token: string | undefined,
): Promise<boolean> {
  if (session.unlocked) return true;
  if (!token) return false;

  const order = orderByToken(token);
  const legacyProduct = (order as { product?: string } | undefined)?.product;
  const isInterview = order?.kind === "interview" || legacyProduct === "interview";
  if (!order || order.status !== "PAID" || !isInterview) return false;
  if (order.sessionId && order.sessionId !== session.id) return false;

  session.unlocked = true;
  await saveSession(session);
  return true;
}

export async function askPanelist(
  session: InterviewSession,
  questionIndex: number,
): Promise<{ text: string; focus: string; engine: "router" | "fallback"; warning?: string }> {
  const setup = sessionSetup(session);
  const focus = fallbackFocus(questionIndex);

  if (routerConfigured()) {
    try {
      const { text } = await chatCompletion(
        [
          { role: "system", content: INTERVIEW_SYSTEM_PROMPT },
          { role: "user", content: interviewUserPrompt(setup, windowTurns(session.turns), focus) },
        ],
        { temperature: 0.65, maxTokens: 420 },
      );

      const cleaned = text.replace(/^["“]|["”]$/g, "").trim();
      if (cleaned.length >= 15 && cleaned.length <= 900) {
        return { text: cleaned, focus, engine: "router" };
      }
      throw new RouterError("Balasan panelis tidak memenuhi format.");
    } catch (error) {
      const reason = error instanceof RouterError ? error.message : (error as Error).message;
      return {
        text: fallbackPanelistReply(lastCandidateAnswer(session), questionIndex, setup),
        focus,
        engine: "fallback",
        warning: "Panelis memakai bank pertanyaan standar.",
      };
    }
  }

  const first = session.turns.filter((t) => t.role === "candidate").length === 0;
  return {
    text: first ? fallbackQuestion(0, setup) : fallbackPanelistReply(lastCandidateAnswer(session), questionIndex, setup),
    focus,
    engine: "fallback",
  };
}

/** Sliding window: ringkasan singkat + maksimal 3 giliran terakhir agar prompt tetap ringkas. */
function windowTurns(turns: InterviewTurn[]): InterviewTurn[] {
  if (turns.length <= 4) return turns;
  const head = turns[0];
  const tail = turns.slice(-3);
  const summary: InterviewTurn = {
    role: "panelist",
    content: `Ringkasan sesi sebelumnya: kandidat sudah menjawab ${turns.filter((t) => t.role === "candidate").length} pertanyaan. Fokus pada giliran terakhir.`,
    at: head?.at ?? new Date().toISOString(),
  };
  return [summary, ...tail];
}

function lastCandidateAnswer(session: InterviewSession): string {
  for (let i = session.turns.length - 1; i >= 0; i -= 1) {
    if (session.turns[i].role === "candidate") return session.turns[i].content;
  }
  return "";
}

export async function buildReport(session: InterviewSession): Promise<InterviewReport> {
  if (session.report) return session.report;

  const startedAt = Date.now();
  const setup = sessionSetup(session);

  if (routerConfigured()) {
    try {
      const { text, model } = await chatCompletion(
        [
          { role: "system", content: REPORT_SYSTEM_PROMPT },
          { role: "user", content: reportUserPrompt(setup, session.turns) },
        ],
        { temperature: 0.3, maxTokens: 2200, json: true },
      );

      const report = normalizeInterviewReport(extractJson<unknown>(text), meta("router", model, startedAt));
      session.report = report;
      return report;
    } catch (error) {
      const reason = error instanceof RouterError ? error.message : (error as Error).message;
      const report = fallbackInterviewReport(
        session.turns,
        setup,
        `Laporan dibuat dengan mesin penilaian standar.`,
      );
      report.meta.latencyMs = Date.now() - startedAt;
      session.report = report;
      return report;
    }
  }

  const report = fallbackInterviewReport(session.turns, setup);
  report.meta.latencyMs = Date.now() - startedAt;
  session.report = report;
  return report;
}
