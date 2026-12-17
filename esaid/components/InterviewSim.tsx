"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getJson, postJson } from "@/lib/client";
import {
  ACCOUNT_EVENT,
  UPGRADE_EVENT,
  notifyAccountChanged,
  rupiah,
  shortDate,
  type AccountResponse,
} from "@/lib/account";
import {
  MAX_ANSWER_CHARS,
  SCHOLARSHIPS,
  type InterviewReport,
  type InterviewSessionView,
  type InterviewSetup,
  type InterviewTurn,
  type Scholarship,
} from "@/lib/types";
import { IconArrowRight, IconCheck, IconLock, IconMessages, IconSend, IconX } from "./icons";
import { UpgradeModal } from "./UpgradeModal";
import { EngineBadge, Meter, ScoreRing, SectionLabel, Spinner } from "./ui";

const DRAFT_KEY = "esaid:interview-draft";

interface StartResponse {
  ok: boolean;
  session: InterviewSessionView;
  message: string;
  focus?: string;
  quota?: AccountResponse["quota"] | null;
}

interface ChatResponse {
  ok: boolean;
  locked?: boolean;
  done?: boolean;
  message?: string;
  focus?: string;
  session: InterviewSessionView;
  report?: InterviewReport;
  paywall?: { price: number };
}

interface SessionResponse {
  ok: boolean;
  session: InterviewSessionView;
  turns: InterviewTurn[];
  report: InterviewReport | null;
}

interface StoredDraft {
  sessionId?: string;
  setup?: InterviewSetup;
}

export function InterviewSim() {
  const [phase, setPhase] = useState<"setup" | "chat" | "report">("setup");
  const [scholarship, setScholarship] = useState<Scholarship>(SCHOLARSHIPS[0]);
  const [major, setMajor] = useState("");
  const [background, setBackground] = useState("");
  const [session, setSession] = useState<InterviewSessionView | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [preferSprint, setPreferSprint] = useState(false);
  const [intent, setIntent] = useState<"session" | "sprint" | undefined>(undefined);
  const [history, setHistory] = useState<AccountResponse["interviews"]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [quota, setQuota] = useState<AccountResponse["quota"] | null>(null);
  const [ready, setReady] = useState(false);
  const searchParams = useSearchParams();
  const pendingRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const sessionId = session?.id;

  const openPay = useCallback(
    (forceSprint?: boolean) => {
      setPreferSprint(forceSprint ?? !(quota && quota.interviewCredits > 0));
      setPayOpen(true);
    },
    [quota],
  );

  const refreshAccount = useCallback(async () => {
    try {
      const data = await getJson<AccountResponse>("/api/account");
      setHistory(data.interviews);
      setQuota(data.quota);
    } catch {
      // abaikan
    }
  }, []);

  const loadSession = useCallback(async (id: string) => {
    const data = await getJson<SessionResponse>(`/api/interview/session?id=${encodeURIComponent(id)}`);
    setSession(data.session);
    setTurns(data.turns);
    setLocked(Boolean(data.session.locked));
    if (data.session.finished && data.report) {
      setReport(data.report);
      setPhase("report");
    } else {
      setReport(null);
      setPhase("chat");
    }
  }, []);

  useEffect(() => {
    void refreshAccount();

    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as StoredDraft;
        if (draft.setup) {
          setScholarship(draft.setup.scholarship);
          setMajor(draft.setup.major);
          setBackground(draft.setup.background);
        }
        if (draft.sessionId) void loadSession(draft.sessionId).catch(() => undefined);
      }
    } catch {
      // draf rusak — mulai bersih
    }
    setReady(true);

    const onChange = () => void refreshAccount();
    window.addEventListener(ACCOUNT_EVENT, onChange);
    return () => window.removeEventListener(ACCOUNT_EVENT, onChange);
  }, [loadSession, refreshAccount]);

  useEffect(() => {
    const upgrade = searchParams.get("upgrade");
    if (upgrade === "interview" || upgrade === "sprint" || upgrade === "session") {
      setPreferSprint(upgrade === "sprint");
      setIntent(upgrade === "session" ? "session" : upgrade === "sprint" ? "sprint" : undefined);
      setPayOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("upgrade");
      window.history.replaceState({}, "", url.toString());
    }
  }, [searchParams]);

  // Tombol "+ Isi Kuota / Upgrade" di navbar: buka modal tanpa reload saat sudah di /wawancara.
  useEffect(() => {
    function onUpgrade(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      setPreferSprint(detail !== "session");
      setIntent(detail === "session" ? "session" : "sprint");
      setPayOpen(true);
    }
    window.addEventListener(UPGRADE_EVENT, onUpgrade);
    return () => window.removeEventListener(UPGRADE_EVENT, onUpgrade);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const draft: StoredDraft = {
        sessionId,
        setup: { scholarship, major, background },
      };
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // abaikan
    }
  }, [ready, sessionId, scholarship, major, background]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, locked]);

  async function start() {
    if (loading) return;
    if (major.trim().length < 3) {
      setError("Isi jurusan atau program tujuan minimal 3 karakter.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await postJson<StartResponse>("/api/interview/start", {
        scholarship,
        major: major.trim(),
        background: background.trim(),
      });
      setSession(data.session);
      setTurns([{ role: "panelist", content: data.message, focus: data.focus, at: new Date().toISOString() }]);
      setLocked(false);
      setReport(null);
      setPhase("chat");
      if (data.quota) setQuota(data.quota);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sesi belum bisa dimulai.");
    } finally {
      setLoading(false);
    }
  }

  async function submit(message: string) {
    if (!sessionId || loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postJson<ChatResponse>("/api/interview/chat", { sessionId, message });
      setSession(data.session);
      if (data.locked) {
        // Simpan jawaban supaya tidak hilang saat modal pembayaran terbuka.
        pendingRef.current = message;
        setAnswer("");
        setTurns((current) => [
          ...current,
          { role: "candidate", content: message, at: new Date().toISOString() },
        ]);
        setLocked(true);
        openPay();
        return;
      }
      pendingRef.current = null;
      setTurns((current) => {
        const next: InterviewTurn[] = [
          ...current,
          { role: "candidate", content: message, at: new Date().toISOString() },
        ];
        if (data.message) {
          next.push({ role: "panelist", content: data.message, focus: data.focus, at: new Date().toISOString() });
        }
        return next;
      });
      setAnswer("");
      if (data.done && data.report) {
        setReport(data.report);
        setPhase("report");
        void refreshAccount();
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        pendingRef.current = message;
        setLocked(true);
        openPay();
      } else {
        setError(err instanceof Error ? err.message : "Jawaban belum terkirim. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function send() {
    if (!sessionId || loading) return;
    const message = answer.trim();
    if (message.length < 2) {
      setError("Tulis jawabanmu dulu.");
      return;
    }
    if (message.length > MAX_ANSWER_CHARS) {
      setError(`Jawaban maksimal ${MAX_ANSWER_CHARS} karakter.`);
      return;
    }
    await submit(message);
  }

  async function afterPaid() {
    if (!sessionId) {
      void refreshAccount();
      return;
    }
    setLocked(false);
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      await submit(pending);
    } else {
      try {
        await loadSession(sessionId);
      } catch {
        // biarkan percakapan yang sudah ada
      }
    }
    void refreshAccount();
  }

  async function openHistory(id: string) {
    setHistoryBusy(true);
    setError(null);
    try {
      await loadSession(id);
      setHistoryOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Riwayat sesi belum bisa dibuka.");
    } finally {
      setHistoryBusy(false);
    }
  }

  function newSession() {
    setSession(null);
    setTurns([]);
    setReport(null);
    setLocked(false);
    setAnswer("");
    setPhase("setup");
    setError(null);
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // abaikan
    }
  }

  const answered = session ? Math.max(0, session.questionsAsked - 1) : 0;
  const total = session?.totalQuestions ?? 7;
  const progress = session ? Math.round((Math.min(answered, total) / total) * 100) : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <section className="card flex min-h-[520px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">Simulasi wawancara</p>
            <h1 className="mt-1 font-serif text-[20px] leading-tight tracking-tight text-carbon">
              Panelis AI, 7 pertanyaan adaptif.
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="text-[11.5px] font-medium text-cobalt transition hover:text-blue-700"
            >
              Riwayat ({history.length})
            </button>
            {phase !== "setup" ? (
              <button
                type="button"
                onClick={newSession}
                className="rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-semibold text-zinc-600 transition hover:border-zinc-300"
              >
                Sesi baru
              </button>
            ) : null}
          </div>
        </div>

        {phase === "setup" ? (
          <div className="flex-1 px-5 py-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Beasiswa target</span>
                <select
                  value={scholarship}
                  onChange={(event) => setScholarship(event.target.value as Scholarship)}
                  className="field"
                >
                  {SCHOLARSHIPS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Jurusan / program</span>
                <input
                  value={major}
                  onChange={(event) => setMajor(event.target.value)}
                  placeholder="mis. Ilmu Komputer"
                  className="field"
                />
              </label>
            </div>
            <label className="mt-3 block">
              <span className="label">Latar belakang singkat</span>
              <textarea
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                rows={6}
                placeholder="Pencapaian, organisasi, atau rencana studi yang ingin kamu tekankan."
                className="field resize-y leading-relaxed"
              />
            </label>

            {error ? (
              <p className="mt-3 rounded-lg border border-crimson/20 bg-crimson-soft px-3 py-2 text-[12px] text-crimson">
                {error}
              </p>
            ) : null}

            <button type="button" onClick={start} disabled={loading} className="btn-primary mt-4 w-full">
              {loading ? <Spinner /> : <IconMessages className="h-4 w-4" />}
              {loading ? "Menyiapkan panelis…" : "Mulai simulasi"}
            </button>
            <p className="mt-2 text-center text-[11px] text-zinc-400">
              Dua pertanyaan pertama gratis. Sesi penuh dan laporan penilaian terbuka setelah pembayaran.
            </p>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-5 py-3">
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>
                  Pertanyaan {Math.min(answered + (phase === "report" ? 0 : 1), total)} dari {total}
                </span>
                <span>{session?.unlocked ? "Akses penuh" : "Sesi gratis"}</span>
              </div>
              <div className="mt-1.5">
                <Meter value={progress} tone={session?.unlocked ? "emerald" : "navy"} />
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto scroll-thin px-5 py-4">
              {turns.map((turn, index) => (
                <div
                  key={`${turn.at}-${index}`}
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-[12.5px] leading-relaxed ${
                    turn.role === "panelist"
                      ? "border border-line bg-canvas text-zinc-700"
                      : "ml-auto bg-carbon text-white"
                  }`}
                >
                  {turn.role === "panelist" ? (
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-cobalt">Panelis</p>
                  ) : null}
                  <p>{turn.content}</p>
                  {turn.focus ? <p className="mt-1.5 text-[10.5px] italic text-zinc-400">Fokus: {turn.focus}</p> : null}
                </div>
              ))}

              {locked ? (
                <div className="rounded-xl border border-crimson/20 bg-crimson-soft p-4">
                  <p className="flex items-center gap-2 text-[12.5px] font-semibold text-crimson">
                    <IconLock className="h-4 w-4" /> Pertanyaan 3–7 terkunci
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-600">
                    Kamu sudah menyelesaikan dua pertanyaan gratis. Buka sisa sesi untuk melanjutkan dan mendapatkan
                    laporan penilaian lengkap.
                  </p>
                  <button
                    type="button"
                    onClick={() => openPay()}
                    className="btn-primary mt-3 w-full sm:w-auto"
                  >
                    Lanjutkan sesi — {rupiah(15_000)}
                  </button>
                </div>
              ) : null}

              {phase === "report" && report ? (
                <div className="rounded-xl border border-line bg-white p-4">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={report.overallScore} size={96} />
                    <div>
                      <p className="eyebrow">Laporan penilaian</p>
                      <p className="mt-1 text-[13px] font-semibold text-carbon">{report.verdict}</p>
                      <div className="mt-1.5">
                        <EngineBadge engine={report.meta.engine} model={report.meta.model} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {report.criteria.map((item) => (
                      <div key={item.label}>
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-zinc-700">{item.label}</span>
                          <span className="tnum font-semibold text-carbon">{item.score}</span>
                        </div>
                        <div className="mt-1">
                          <Meter value={item.score} tone={item.score >= 80 ? "emerald" : "navy"} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <SectionLabel>Kekuatan</SectionLabel>
                      <ul className="space-y-1.5 text-[12px] text-zinc-600">
                        {report.strengths.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <SectionLabel>Perlu diperbaiki</SectionLabel>
                      <ul className="space-y-1.5 text-[12px] text-zinc-600">
                        {report.gaps.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-crimson" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-4">
                    <SectionLabel>Langkah berikutnya</SectionLabel>
                    <ol className="space-y-1.5 text-[12px] text-zinc-600">
                      {report.nextSteps.map((item, index) => (
                        <li key={item} className="flex gap-2">
                          <span className="font-mono text-[10px] text-zinc-400">{index + 1}.</span>
                          {item}
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                      Contoh jawaban yang lebih kuat
                    </p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-600">{report.sampleAnswer}</p>
                  </div>
                </div>
              ) : null}

              <div ref={bottomRef} />
            </div>

            {phase === "chat" && !locked ? (
              <div className="border-t border-line px-5 py-3">
                <label className="block">
                  <span className="label">
                    <span>Jawabanmu</span>
                    <span className={`text-[11px] font-medium ${answer.length > MAX_ANSWER_CHARS ? "text-crimson" : "text-zinc-400"}`}>
                      {answer.length} / {MAX_ANSWER_CHARS}
                    </span>
                  </span>
                  <textarea
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value.slice(0, MAX_ANSWER_CHARS + 200))}
                    rows={3}
                    placeholder="Jawab dengan contoh konkret dan hasil yang terukur."
                    className="field resize-none leading-relaxed"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                  />
                </label>
                {error ? <p className="mt-2 text-[11.5px] text-crimson">{error}</p> : null}
                <button
                  type="button"
                  onClick={send}
                  disabled={loading || answer.trim().length < 2}
                  className="btn-primary mt-2 w-full"
                >
                  {loading ? <Spinner /> : <IconSend className="h-4 w-4" />}
                  {loading ? "Panelis menanggapi…" : "Kirim jawaban"}
                </button>
              </div>
            ) : null}

            {phase === "report" && !session?.unlocked ? (
              <div className="border-t border-line px-5 py-3">
                <button
                  type="button"
                  onClick={() => openPay()}
                  className="btn-primary w-full"
                >
                  <IconLock className="h-4 w-4" /> Buka laporan penilaian — {rupiah(15_000)}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      <aside className="space-y-4">
        <div className="card p-5">
          <p className="eyebrow">Cara panelis menilai</p>
          <ul className="mt-3 space-y-2.5 text-[12.5px] text-zinc-600">
            {[
              "Struktur jawaban: pembuka, bukti, penutup.",
              "Kedalaman argumen dan relevansi dengan beasiswa.",
              "Kejelasan bahasa dan dampak yang terukur.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                {item}
              </li>
            ))}
          </ul>
          {quota ? (
            <p className="mt-4 rounded-lg bg-canvas px-3 py-2 text-[11.5px] text-muted">
              Sisa kuota wawancara: <span className="font-semibold text-carbon">{quota.interviewCredits}</span>
              {quota.plan === "sprint" && quota.expiresAt
                ? ` · aktif s.d. ${new Date(quota.expiresAt).toLocaleDateString("id-ID")}`
                : ""}
            </p>
          ) : null}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Riwayat sesi</p>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="text-[11.5px] font-medium text-cobalt transition hover:text-blue-700"
            >
              Lihat semua
            </button>
          </div>
          {history.length === 0 ? (
            <p className="mt-3 text-[12px] text-zinc-400">Belum ada sesi tersimpan.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {history.slice(0, 4).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openHistory(item.id)}
                    className="w-full rounded-lg border border-line px-3 py-2 text-left transition hover:border-cobalt/40 hover:bg-cobalt-soft/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12px] font-semibold text-carbon">{item.major || item.scholarship}</span>
                      <span className="tnum text-[12px] font-semibold text-cobalt">{item.score ?? "—"}</span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-zinc-400">
                      {item.questionsAsked} pertanyaan · {shortDate(item.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      <UpgradeModal
        open={payOpen}
        kind="interview"
        sessionId={sessionId}
        preferSprint={preferSprint}
        intent={intent}
        onClose={() => setPayOpen(false)}
        onPaid={() => void afterPaid()}
      />

      {historyOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <div>
                <p className="text-[13.5px] font-semibold text-carbon">Riwayat Wawancara</p>
                <p className="text-[11px] text-zinc-400">{history.length} sesi tersimpan</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Tutup riwayat"
                className="grid h-8 w-8 place-items-center rounded-lg text-zinc-400 transition hover:bg-zinc-100"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scroll-thin px-4 py-3">
              {history.length === 0 ? (
                <p className="mt-8 text-center text-[12.5px] text-zinc-400">Belum ada sesi wawancara tersimpan.</p>
              ) : (
                <ul className="space-y-2">
                  {history.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void openHistory(item.id)}
                        disabled={historyBusy}
                        className="w-full rounded-xl border border-line p-3 text-left transition hover:border-cobalt/40 hover:bg-cobalt-soft/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-carbon">{item.scholarship}</span>
                          <span className="tnum font-serif text-[15px] font-semibold text-cobalt">
                            {item.score ?? "—"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {item.major} · {item.questionsAsked} pertanyaan · {shortDate(item.createdAt)}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-[10.5px] text-zinc-400">
                          {item.finished ? (
                            <>
                              <IconCheck className="h-3 w-3 text-emerald" /> Selesai
                            </>
                          ) : (
                            <>
                              <IconMessages className="h-3 w-3" /> Berjalan
                            </>
                          )}
                          {item.unlocked ? " · akses penuh" : " · skor ringkas"}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-line px-4 py-3">
              <button type="button" onClick={() => setHistoryOpen(false)} className="btn-ghost w-full">
                Tutup <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
