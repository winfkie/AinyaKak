"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { postJson } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SAMPLE_BACKGROUND, SAMPLE_MAJOR } from "@/lib/samples";
import { SCHOLARSHIPS, TOTAL_INTERVIEW_QUESTIONS } from "@/lib/types";
import type {
  InterviewReport,
  InterviewSessionView,
  Scholarship,
} from "@/lib/types";
import { PaymentModal } from "./PaymentModal";
import { CopyButton, EngineBadge, Meter, ScoreRing, SectionLabel, Spinner } from "./ui";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconLock,
  IconMessages,
  IconSend,
  IconSparkles,
  IconTarget,
} from "./icons";

interface StartResponse {
  ok: boolean;
  session: InterviewSessionView;
  message: string;
  engine: "router" | "fallback";
  warning?: string;
}

interface ChatResponse {
  ok: boolean;
  session: InterviewSessionView;
  locked?: boolean;
  done?: boolean;
  message?: string;
  report?: InterviewReport;
  engine?: "router" | "fallback";
  warning?: string;
}

type Message = { role: "panelist" | "candidate"; content: string };

const INTERVIEW_DRAFT_KEY = "scholarprep:interview-draft";

export function InterviewSim() {
  const [phase, setPhase] = useState<"setup" | "chat">("setup");
  const [scholarship, setScholarship] = useState<Scholarship>("LPDP");
  const [major, setMajor] = useState("");
  const [background, setBackground] = useState("");

  const [session, setSession] = useState<InterviewSessionView | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const [locked, setLocked] = useState(false);
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [unlockToken, setUnlockToken] = useState<string | undefined>(undefined);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [autoPay, setAutoPay] = useState(false);
  // Akses premium hanya boleh datang dari server (sesi login + order PAID).
  const [premium, setPremium] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);
  const [engine, setEngine] = useState<"router" | "fallback">("fallback");

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(INTERVIEW_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as Record<string, unknown>;
      if (typeof draft.major === "string") setMajor(draft.major);
      if (typeof draft.background === "string") setBackground(draft.background);
      if (typeof draft.scholarship === "string" && SCHOLARSHIPS.includes(draft.scholarship as Scholarship)) {
        setScholarship(draft.scholarship as Scholarship);
      }
      const saved = draft.session as InterviewSessionView | undefined;
      if (saved && typeof saved.id === "string") {
        setSession(saved);
        if (Array.isArray(draft.messages)) setMessages(draft.messages as Message[]);
        // Kunci dihitung ulang dari data sesi, bukan dari flag draf.
        if (saved.locked || (!saved.unlocked && saved.questionsAsked >= saved.freeQuestions)) {
          setLocked(true);
        }
        if (draft.report && typeof draft.report === "object") setReport(draft.report as InterviewReport);
        if (draft.engine === "router" || draft.engine === "fallback") setEngine(draft.engine);
        setPhase("chat");
      }
    } catch {
      /* draf rusak: abaikan */
    }
  }, []);

  async function loadAccess() {
    let sessionId: string | undefined;
    try {
      const raw = localStorage.getItem(INTERVIEW_DRAFT_KEY);
      const saved = raw ? (JSON.parse(raw) as { session?: InterviewSessionView }).session : undefined;
      sessionId = saved?.id;
    } catch {
      sessionId = undefined;
    }

    const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
    try {
      const res = await fetch(`/api/payment/access${query}`, { cache: "no-store" });
      const data = (await res.json()) as { interview?: boolean; interviewToken?: string | null };
      if (!data?.interview) {
        setPremium(false);
        return;
      }
      setPremium(true);
      if (data.interviewToken) setUnlockToken(data.interviewToken);
      setLocked(false);
    } catch {
      /* tamu atau jaringan gagal: kunci tetap berlaku */
      setPremium(false);
    } finally {
      setAccessChecked(true);
    }
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("upgrade") === "interview") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
      setAutoPay(true);
    }
    void loadAccess();
  }, []);

  // Sesi berubah (mis. keluar akun) harus mencabut akses premium saat itu juga.
  useEffect(() => {
    const client = supabaseBrowser();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange(() => {
      void loadAccess();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!autoPay || !session || !accessChecked) return;
    setAutoPay(false);
    if (!premium) setPayOpen(true);
  }, [autoPay, session, accessChecked, premium]);

  useEffect(() => {
    if (!session) return;
    try {
      localStorage.setItem(
        INTERVIEW_DRAFT_KEY,
        JSON.stringify({ scholarship, major, background, session, messages, locked, unlockToken, report, engine }),
      );
    } catch {
      /* kuota penuh: abaikan */
    }
  }, [scholarship, major, background, session, messages, locked, unlockToken, report, engine]);

  const answered = session?.questionsAsked ?? 0;
  const canStart = major.trim().length >= 3 && background.trim().length >= 30;

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
  }

  async function start() {
    if (!canStart || loading) {
      setError("Isi jurusan tujuan (min. 3 karakter) dan ringkasan esai/CV (min. 30 karakter).");
      return;
    }

    setLoading(true);
    setError(null);
    setWarning(null);
    setReport(null);
    setLocked(false);
    setPremium(false);
    setPendingAnswer(null);
    setUnlockToken(undefined);

    try {
      const data = await postJson<StartResponse>("/api/interview/start", { scholarship, major, background });
      setSession(data.session);
      setMessages([{ role: "panelist", content: data.message }]);
      setEngine(data.engine);
      if (data.warning) setWarning(data.warning);
      setPhase("chat");
      scrollToBottom();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function send(
    answerOverride?: string,
    tokenOverride?: string,
    options: { ignoreLock?: boolean; skipEcho?: boolean } = {},
  ) {
    const text = (answerOverride ?? input).trim();
    if (!text || !session || loading) return;
    if (locked && !options.ignoreLock) return;
    if (report) return;

    setInput("");
    setError(null);
    setLoading(true);
    if (!options.skipEcho) {
      setMessages((prev) => [...prev, { role: "candidate", content: text }]);
    }
    scrollToBottom();

    try {
      const data = await postJson<ChatResponse>("/api/interview/chat", {
        sessionId: session.id,
        message: text,
        unlockToken: tokenOverride ?? unlockToken,
      });

      setSession(data.session);

      if (data.locked) {
        setLocked(true);
        setPendingAnswer(text);
      } else if (data.done && data.report) {
        setReport(data.report);
        setLocked(false);
      } else if (data.message) {
        setMessages((prev) => [...prev, { role: "panelist", content: data.message as string }]);
        if (data.engine) setEngine(data.engine);
        if (data.warning) setWarning(data.warning);
      }
      scrollToBottom();
    } catch (err) {
      setError((err as Error).message);
      if (!options.skipEcho) setMessages((prev) => prev.slice(0, -1));
      setInput(text);
    } finally {
      setLoading(false);
    }
  }

  function handlePaid(token: string) {
    setPremium(true);
    setUnlockToken(token);
    setLocked(false);
    setPayOpen(false);

    const pending = pendingAnswer;
    setPendingAnswer(null);
    if (pending) {
      void send(pending, token, { ignoreLock: true, skipEcho: true });
    }
  }

  function reset() {
    setPhase("setup");
    setSession(null);
    setMessages([]);
    setReport(null);
    setLocked(false);
    setPendingAnswer(null);
    setUnlockToken(undefined);
    setInput("");
    setError(null);
    setWarning(null);
  }

  const reportText = useMemo(() => {
    if (!report) return "";
    return [
      `Laporan Penilaian Wawancara — ${scholarship}`,
      `Skor total: ${report.overallScore}/100`,
      report.verdict,
      "",
      ...report.criteria.map((c) => `- ${c.label}: ${c.score} — ${c.note}`),
      "",
      "Kekuatan:",
      ...report.strengths.map((s) => `+ ${s}`),
      "",
      "Celah:",
      ...report.gaps.map((s) => `- ${s}`),
      "",
      "Langkah berikutnya:",
      ...report.nextSteps.map((s, i) => `${i + 1}. ${s}`),
      "",
      `Contoh jawaban: ${report.sampleAnswer}`,
    ].join("\n");
  }, [report, scholarship]);

  /* ------------------------------- setup -------------------------------- */
  if (phase === "setup") {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#EEF2FA] to-white text-navy ring-1 ring-inset ring-navy/10">
                <IconMessages className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">Mulai simulasi wawancara</h2>
                <p className="text-xs text-slate-500">Panelis menyesuaikan pertanyaan dari konteksmu.</p>
              </div>
            </div>
            <span className="step">01</span>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="iv-scholarship" className="label">
                Beasiswa tujuan
              </label>
              <div className="relative">
                <select
                  id="iv-scholarship"
                  value={scholarship}
                  onChange={(event) => setScholarship(event.target.value as Scholarship)}
                  className="field appearance-none pr-9"
                >
                  {SCHOLARSHIPS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <IconChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div>
              <label htmlFor="iv-major" className="label">
                Jurusan tujuan
              </label>
              <input
                id="iv-major"
                value={major}
                onChange={(event) => setMajor(event.target.value)}
                placeholder="Contoh: Magister Kebijakan Publik, University of Melbourne"
                className="field"
              />
            </div>

            <div>
              <div className="label">
                <label htmlFor="iv-background">Ringkasan esai / CV</label>
                <span className="font-mono text-[11px] font-normal text-slate-400">
                  {background.trim().length} karakter
                </span>
              </div>
              <textarea
                id="iv-background"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                rows={7}
                placeholder="Tulis 3-5 baris: latar belakang, pengalaman paling relevan, dan rencana setelah studi."
                className="field min-h-[150px] resize-y leading-relaxed"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-400">Semakin konkret, semakin tajam pertanyaan panelis.</p>
                <button
                  type="button"
                  onClick={() => {
                    setMajor(SAMPLE_MAJOR);
                    setBackground(SAMPLE_BACKGROUND);
                  }}
                  className="shrink-0 text-[11px] font-semibold text-navy underline-offset-2 hover:underline"
                >
                  Muat contoh
                </button>
              </div>
            </div>

            {error ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <button type="button" onClick={start} disabled={loading || !canStart} className="btn-primary w-full py-3">
              {loading ? (
                <>
                  <Spinner /> Menghubungkan panelis…
                </>
              ) : (
                <>
                  <IconMessages className="h-4 w-4" /> Mulai Wawancara
                </>
              )}
            </button>

            <p className="text-center text-[11px] leading-relaxed text-slate-400">
              2 pertanyaan pertama gratis · sesi berakhir saat tab ditutup
            </p>
          </div>
        </section>

        <section className="card flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Yang dinilai panelis</p>
              <h2 className="mt-1 font-serif text-lg font-semibold text-ink">Rubrik wawancara</h2>
            </div>
            <span className="step">02</span>
          </div>

          <div className="space-y-3">
            {[
              ["Kejelasan motivasi", "Alasan memilih bidang dan waktu studi."],
              ["Relevansi tujuan", "Kaitan rencana studi dengan beasiswa."],
              ["Kedalaman bukti", "Angka, peran, dan hasil yang bisa diverifikasi."],
              ["Rencana kontribusi", "Peran dan target setelah lulus."],
              ["Komunikasi & ketahanan", "Struktur jawaban saat ditekan."],
            ].map(([title, note], index) => (
              <div key={title} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-navy/[0.07] font-mono text-[11px] font-semibold text-navy">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-ink">{title}</p>
                  <p className="text-[11.5px] leading-relaxed text-slate-500">{note}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto space-y-2 pt-4">
            <div className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-3">
              <IconTarget className="h-4 w-4 text-navy" />
              <p className="text-[12px] text-slate-600">
                <strong className="font-semibold text-ink">{TOTAL_INTERVIEW_QUESTIONS} pertanyaan</strong> · 1 laporan penilaian
                dengan skor dan contoh jawaban.
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Panelis tidak menyanjung. Jawaban normatif tanpa bukti akan ditekan dengan pertanyaan lanjutan.
            </p>
          </div>
        </section>
      </div>
    );
  }

  /* -------------------------------- chat -------------------------------- */
  const progress = Math.min(answered, TOTAL_INTERVIEW_QUESTIONS);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
      <section className="card flex min-h-[560px] flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy font-serif text-sm font-semibold text-white">
              PB
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">Panelis Beasiswa</p>
              <p className="truncate text-[11px] text-slate-500">
                {scholarship} · {major || "jurusan belum diisi"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full bg-canvas px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-500 sm:inline">
              {progress}/{TOTAL_INTERVIEW_QUESTIONS}
            </span>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Sesi baru
            </button>
          </div>
        </header>

        <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2 sm:px-5">
          {Array.from({ length: TOTAL_INTERVIEW_QUESTIONS }).map((_, index) => (
            <span
              key={index}
              className={`h-1 flex-1 rounded-full transition-colors ${
                index < progress ? "bg-navy" : "bg-slate-200"
              }`}
            />
          ))}
        </div>

        <div ref={scrollRef} className="scroll-thin flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
          {messages.map((message, index) =>
            message.role === "panelist" ? (
              <div key={index} className="flex items-start gap-2.5">
                <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy/[0.08] font-serif text-[10px] font-semibold text-navy">
                  PB
                </div>
                <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
                  <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-700">{message.content}</p>
                </div>
              </div>
            ) : (
              <div key={index} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-navy px-3.5 py-2.5">
                  <p className="whitespace-pre-line text-[13px] leading-relaxed text-white">{message.content}</p>
                </div>
              </div>
            ),
          )}

          {loading ? (
            <div className="flex items-center gap-2.5">
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy/[0.08] font-serif text-[10px] font-semibold text-navy">
                PB
              </div>
              <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-3">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="h-1.5 w-1.5 animate-blink rounded-full bg-slate-400"
                    style={{ animationDelay: `${dot * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {locked ? (
            <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-navy/15 bg-gradient-to-br from-navy-soft via-white to-emerald/[0.05] p-4">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald/10 blur-xl"
              />
              <div className="relative flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2749A3] to-[#14275E] text-white shadow-navy">
                  <IconLock className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-serif text-[15px] font-semibold text-ink">Sesi gratis sudah habis</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
                    Kamu sudah menjawab 2 pertanyaan pertama. Buka sisa sesi untuk melanjutkan wawancara dan
                    mendapatkan laporan penilaian.
                  </p>
                  <button type="button" onClick={() => setPayOpen(true)} className="btn-accent mt-3 w-full py-3 text-[12.5px]">
                    Lanjutkan Sesi Penuh (7 Pertanyaan + Laporan Penilaian) — Rp25.000
                  </button>
                  <p className="mt-2 text-[11px] text-slate-400">QRIS · akses terbuka otomatis setelah pembayaran</p>
                </div>
              </div>
            </div>
          ) : null}

          {report && premium ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald/20 bg-emerald/[0.06] px-3 py-2.5 text-[12px] font-semibold text-emerald">
              <IconCheck className="h-4 w-4" /> Wawancara selesai — laporan penilaian tersedia di samping.
            </div>
          ) : null}
        </div>

        {warning && !(report && premium) ? (
          <p className="mx-4 mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 sm:mx-5">
            {warning}
          </p>
        ) : null}

        <div className="border-t border-slate-100 bg-white px-4 py-3 sm:px-5">
          {report && premium ? (
            <button type="button" onClick={reset} className="btn-ghost w-full">
              Mulai sesi wawancara baru
            </button>
          ) : report ? (
            <button type="button" onClick={() => setPayOpen(true)} className="btn-primary w-full">
              Buka laporan penilaian — Rp25.000
            </button>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                  rows={1}
                  disabled={loading || locked}
                  placeholder={
                    locked ? "Sesi terkunci — buka sesi penuh untuk melanjutkan." : "Tulis jawabanmu… (Enter kirim, Shift+Enter baris baru)"
                  }
                  className="field max-h-32 min-h-[44px] resize-none py-2.5 leading-relaxed disabled:bg-slate-50 disabled:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={loading || locked || input.trim().length < 2}
                  aria-label="Kirim jawaban"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2749A3] to-[#14275E] text-white shadow-navy transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
                >
                  {loading ? <Spinner /> : <IconSend className="h-4 w-4" />}
                </button>
              </div>
              {error ? <p className="mt-2 text-[11px] text-red-600">{error}</p> : null}
              <p className="mt-1.5 text-[10.5px] text-slate-400">
                Jawab 60-90 detik. Panelis akan mengejar detail jika jawabanmu terlalu umum.
              </p>
            </>
          )}
        </div>
      </section>

      {/* ------------------------------ report ----------------------------- */}
      <aside className="space-y-4">
        {report && premium ? (
          <div className="card animate-fade-up p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Laporan penilaian</p>
                <h2 className="mt-1 font-serif text-lg font-semibold text-ink">Hasil wawancara</h2>
              </div>
              <CopyButton value={reportText} label="Salin" />
            </div>

            <div className="mt-4 flex items-center gap-4">
              <ScoreRing score={report.overallScore} size={112} caption="skor total" />
              <div className="min-w-0">
                <EngineBadge engine={report.meta.engine} model={report.meta.model} />
                <p className="mt-2 text-[13px] leading-relaxed text-slate-600">{report.verdict}</p>
              </div>
            </div>

            <div className="mt-5">
              <SectionLabel>Kriteria</SectionLabel>
              <div className="space-y-3">
                {report.criteria.map((criterion) => (
                  <div key={criterion.label}>
                    <div className="mb-1 flex items-baseline justify-between gap-2">
                      <span className="text-[12.5px] font-medium text-slate-700">{criterion.label}</span>
                      <span className="font-mono text-[11px] font-semibold text-ink">{criterion.score}</span>
                    </div>
                    <Meter
                      value={criterion.score}
                      tone={criterion.score >= 75 ? "emerald" : criterion.score >= 60 ? "navy" : "amber"}
                    />
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{criterion.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div>
                <p className="eyebrow mb-1.5">Kekuatan</p>
                <ul className="space-y-1">
                  {report.strengths.map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                      <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Celah</p>
                <ul className="space-y-1">
                  {report.gaps.map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                      <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Langkah berikutnya</p>
                <ol className="space-y-1">
                  {report.nextSteps.map((item, index) => (
                    <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded bg-navy/[0.08] font-mono text-[9px] font-semibold text-navy">
                        {index + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-navy/15 bg-navy/[0.02] p-3.5">
              <p className="eyebrow mb-1.5">Contoh jawaban</p>
              <p className="text-[12.5px] leading-relaxed text-slate-700">{report.sampleAnswer}</p>
            </div>

            {report.meta.engine === "fallback" && report.meta.note ? (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                {report.meta.note}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="card p-5">
            <p className="eyebrow">Status sesi</p>
            <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
              {locked ? "Menunggu pembayaran" : "Wawancara berjalan"}
            </h2>
            <div className="mt-4 space-y-2.5 text-[12.5px] text-slate-600">
              <div className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2">
                <span>Pertanyaan terjawab</span>
                <span className="font-mono font-semibold text-ink">
                  {progress}/{TOTAL_INTERVIEW_QUESTIONS}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2">
                <span>Akses sesi penuh</span>
                <span className={`font-semibold ${unlockToken ? "text-emerald" : "text-slate-500"}`}>
                  {unlockToken ? "Terbuka" : "Terkunci"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2">
                <span>Mesin panelis</span>
                <EngineBadge engine={engine} />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                <IconSparkles className="h-3.5 w-3.5 text-navy" /> Tips menjawab
              </p>
              <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-slate-500">
                <li>Mulai dari situasi konkret, bukan definisi.</li>
                <li>Sebut satu angka di setiap cerita.</li>
                <li>Tutup dengan apa yang kamu ubah setelah itu.</li>
              </ul>
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
              <IconArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Laporan penilaian muncul otomatis setelah pertanyaan ke-{TOTAL_INTERVIEW_QUESTIONS}.
            </p>
          </div>
        )}
      </aside>

      <PaymentModal
        open={payOpen}
        product="interview"
        sessionId={session?.id}
        onClose={() => setPayOpen(false)}
        onPaid={handlePaid}
      />
    </div>
  );
}
