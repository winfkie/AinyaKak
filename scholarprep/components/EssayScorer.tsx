"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, getJson, postJson } from "@/lib/client";
import {
  ACCOUNT_EVENT,
  notifyAccountChanged,
  rupiah,
  shortDate,
  type AccountResponse,
} from "@/lib/account";
import {
  ESSAY_TYPES,
  MAX_WORDS,
  MIN_WORDS,
  SCHOLARSHIPS,
  type EssayAnalysis,
  type EssayType,
  type Scholarship,
} from "@/lib/types";
import { IconArrowRight, IconCheck, IconFileText, IconLock, IconX } from "./icons";
import { UpgradeModal } from "./UpgradeModal";
import { EngineBadge, Meter, ScoreRing, SectionLabel, Spinner } from "./ui";

const DRAFT_KEY = "scholarprep:essay-draft";

interface AnalyzeResponse {
  ok: boolean;
  analysis: EssayAnalysis;
  unlocked: boolean;
  essayId?: string;
  signedIn: boolean;
  quota: AccountResponse["quota"];
  warning?: string;
}

interface Draft {
  scholarship: Scholarship;
  essayType: EssayType;
  text: string;
  essayId?: string;
}

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function EssayScorer() {
  const [scholarship, setScholarship] = useState<Scholarship>(SCHOLARSHIPS[0]);
  const [essayType, setEssayType] = useState<EssayType>(ESSAY_TYPES[0]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<EssayAnalysis | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [essayId, setEssayId] = useState<string | undefined>();
  const [quota, setQuota] = useState<AccountResponse["quota"] | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [history, setHistory] = useState<AccountResponse["essays"]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [preferSprint, setPreferSprint] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const words = useMemo(() => wordCount(text), [text]);
  const tooShort = words > 0 && words < MIN_WORDS;
  const tooLong = words > MAX_WORDS;
  const canAnalyze = words >= MIN_WORDS && words <= MAX_WORDS && !loading;

  const refreshAccount = useCallback(async () => {
    try {
      const data = await getJson<AccountResponse>("/api/account");
      setQuota(data.quota);
      setSignedIn(data.signedIn);
      setHistory(data.essays);
    } catch {
      // abaikan; UI tetap bisa dipakai
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<Draft>;
        if (draft.scholarship && (SCHOLARSHIPS as readonly string[]).includes(draft.scholarship)) {
          setScholarship(draft.scholarship as Scholarship);
        }
        if (draft.essayType && (ESSAY_TYPES as readonly string[]).includes(draft.essayType)) {
          setEssayType(draft.essayType as EssayType);
        }
        if (typeof draft.text === "string") setText(draft.text);
        if (typeof draft.essayId === "string" && draft.essayId) {
          const storedId = draft.essayId;
          setEssayId(storedId);
          void getJson<{ analysis: EssayAnalysis; unlocked: boolean }>(
            `/api/essay/get?id=${encodeURIComponent(storedId)}`,
          )
            .then((data) => {
              setAnalysis(data.analysis);
              setUnlocked(data.unlocked);
            })
            .catch(() => undefined);
        }
      }
    } catch {
      // draf rusak — mulai bersih
    }
    setReady(true);
    void refreshAccount();

    const onChange = () => void refreshAccount();
    window.addEventListener(ACCOUNT_EVENT, onChange);
    return () => window.removeEventListener(ACCOUNT_EVENT, onChange);
  }, [refreshAccount]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ scholarship, essayType, text, essayId }));
    } catch {
      // penyimpanan penuh / mode privat
    }
  }, [ready, scholarship, essayType, text, essayId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const upgrade = params.get("upgrade");
    if (upgrade === "essay" || upgrade === "sprint") {
      setPreferSprint(upgrade === "sprint");
      setPayOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("upgrade");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  async function analyze() {
    if (!canAnalyze) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const data = await postJson<AnalyzeResponse>("/api/essay/analyze", { scholarship, essayType, text });
      setAnalysis(data.analysis);
      setUnlocked(data.unlocked);
      setEssayId(data.essayId);
      setQuota(data.quota);
      setSignedIn(data.signedIn);
      if (!data.unlocked) setNotice("Skor ringkas siap. Buka analisis detail untuk melihat catatan per paragraf dan draf rewrite.");
      void refreshAccount();
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setError(err.message);
        setPreferSprint(false);
        setPayOpen(true);
      } else {
        setError(err instanceof Error ? err.message : "Esai belum bisa dinilai. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function openHistory(id: string) {
    setHistoryBusy(true);
    setError(null);
    try {
      const data = await getJson<{ analysis: EssayAnalysis; unlocked: boolean; essay: { scholarship: string } }>(
        `/api/essay/get?id=${encodeURIComponent(id)}`,
      );
      setAnalysis(data.analysis);
      setUnlocked(data.unlocked);
      setEssayId(id);
      setHistoryOpen(false);
      if (!data.unlocked) setNotice("Riwayat ini tersimpan sebagai skor ringkas. Buka sesi untuk membaca analisis lengkapnya.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Riwayat esai belum bisa dibuka.");
    } finally {
      setHistoryBusy(false);
    }
  }

  async function afterPaid() {
    if (!essayId) {
      void refreshAccount();
      return;
    }
    try {
      const data = await getJson<{ analysis: EssayAnalysis; unlocked: boolean }>(
        `/api/essay/get?id=${encodeURIComponent(essayId)}`,
      );
      setAnalysis(data.analysis);
      setUnlocked(data.unlocked);
    } catch {
      // biarkan UI lama; refresh akun tetap dijalankan
    }
    setNotice("Akses terbuka. Analisis detail dan draf rewrite sudah bisa dibaca.");
    void refreshAccount();
  }

  const remaining = quota?.essayCredits ?? 0;
  const canUseCredit = signedIn && remaining > 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <section className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Evaluasi esai</p>
            <h1 className="mt-1.5 font-serif text-[26px] leading-tight tracking-tight text-carbon">
              Esaimu dinilai per paragraf.
            </h1>
          </div>
          <span className="chip shrink-0">
            {signedIn ? (canUseCredit ? `${remaining} kuota esai` : "Gratis dicoba") : "Gratis dicoba"}
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Jenis beasiswa</span>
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
            <span className="label">Jenis esai</span>
            <select
              value={essayType}
              onChange={(event) => setEssayType(event.target.value as EssayType)}
              className="field"
            >
              {ESSAY_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-4 block">
          <span className="label">
            <span>Teks esai</span>
            <span className={`text-[11.5px] font-medium ${tooLong ? "text-crimson" : tooShort ? "text-amber-600" : "text-zinc-400"}`}>
              {words} / {MAX_WORDS} kata
            </span>
          </span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={12}
            placeholder="Tempel esai beasiswamu di sini. Minimal 100 kata, maksimal 1.500 kata."
            className="field min-h-[240px] resize-y leading-relaxed"
          />
        </label>

        <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-zinc-400">
          <span>
            {tooShort ? `Tambah ${MIN_WORDS - words} kata lagi.` : tooLong ? "Potong bagian yang tidak menambah bukti." : "100–1.500 kata."}
          </span>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="font-medium text-cobalt transition hover:text-blue-700"
          >
            Riwayat Cek Esai ({history.length})
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-crimson/20 bg-crimson-soft px-3 py-2 text-[12px] text-crimson">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-3 rounded-lg border border-cobalt/15 bg-cobalt-soft px-3 py-2 text-[12px] text-cobalt">
            {notice}
          </p>
        ) : null}

        <button type="button" onClick={analyze} disabled={!canAnalyze} className="btn-primary mt-4 w-full">
          {loading ? <Spinner /> : <IconFileText className="h-4 w-4" />}
          {loading ? "Menilai esai…" : "Nilai esai sekarang"}
        </button>
        {!signedIn ? (
          <p className="mt-2 text-center text-[11px] text-zinc-400">
            Masuk untuk menyimpan riwayat dan membuka analisis lengkap.
          </p>
        ) : null}
      </section>

      <section className="card overflow-hidden">
        {!analysis ? (
          <div className="flex h-full min-h-[420px] flex-col items-center justify-center px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-line bg-canvas text-cobalt">
              <IconFileText className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-serif text-lg font-semibold text-carbon">Panel skor menunggu esaimu</h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
              Skor 0–100, rincian lima dimensi, catatan per paragraf, dan draf rewrite muncul di sini.
            </p>
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Laporan penilaian</p>
                <h2 className="mt-1.5 font-serif text-[20px] leading-tight text-carbon">{analysis.band}</h2>
                <p className="mt-1 text-[12px] text-muted">{analysis.headline}</p>
              </div>
              <ScoreRing score={analysis.score} size={112} />
            </div>

            <div className="mt-5 space-y-2">
              {analysis.summary.map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="text-[12.5px] leading-relaxed text-zinc-600">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="mt-5">
              <SectionLabel>Rincian dimensi</SectionLabel>
              <div className="space-y-2.5">
                {analysis.breakdown.map((item) => (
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
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <EngineBadge engine={analysis.meta.engine} model={analysis.meta.model} />
              {unlocked ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald">
                  <IconCheck className="h-3.5 w-3.5" /> Akses penuh
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                  <IconLock className="h-3.5 w-3.5" /> Skor ringkas
                </span>
              )}
            </div>

            {unlocked ? (
              <div className="mt-5 space-y-5">
                <div>
                  <SectionLabel>Catatan per paragraf</SectionLabel>
                  <div className="space-y-2.5">
                    {analysis.paragraphNotes.map((note) => (
                      <article key={`${note.paragraph}-${note.weakness.slice(0, 12)}`} className="rounded-xl border border-line p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                            Paragraf {note.paragraph}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              note.severity === "tinggi"
                                ? "bg-crimson-soft text-crimson"
                                : note.severity === "sedang"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {note.severity}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-600">{note.weakness}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-cobalt">{note.suggestion}</p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <SectionLabel>Kekuatan</SectionLabel>
                    <ul className="space-y-1.5 text-[12px] text-zinc-600">
                      {analysis.strengths.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <SectionLabel>Risiko revisi</SectionLabel>
                    <ul className="space-y-1.5 text-[12px] text-zinc-600">
                      {analysis.risks.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-crimson" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <SectionLabel>Draf rewrite</SectionLabel>
                  <div className="rounded-xl border border-line bg-canvas p-3.5">
                    <p className="text-[12px] font-semibold text-carbon">{analysis.rewrite.title}</p>
                    <div className="mt-2 space-y-2">
                      {analysis.rewrite.paragraphs.map((paragraph, index) => (
                        <p key={index} className="text-[12px] leading-relaxed text-zinc-600">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] italic text-zinc-400">{analysis.rewrite.closingNote}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative mt-5">
                <div aria-hidden className="locked space-y-3">
                  <div className="h-4 w-2/3 rounded bg-zinc-200" />
                  <div className="h-3 w-full rounded bg-zinc-100" />
                  <div className="h-3 w-5/6 rounded bg-zinc-100" />
                  <div className="h-3 w-4/5 rounded bg-zinc-100" />
                  <div className="h-24 w-full rounded-xl bg-zinc-100" />
                  <div className="h-3 w-3/4 rounded bg-zinc-100" />
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPreferSprint(false);
                      setPayOpen(true);
                    }}
                    className="rounded-xl border border-line bg-white px-4 py-3 text-center shadow-card transition hover:border-cobalt/40"
                  >
                    <span className="flex items-center justify-center gap-2 text-[12.5px] font-semibold text-carbon">
                      <IconLock className="h-4 w-4 text-cobalt" />
                      Buka analisis detail per paragraf &amp; draf rewrite
                    </span>
                    <span className="mt-1 block text-[11px] text-muted">
                      Mulai {rupiah(15_000)} untuk sesi ini, atau paket Sprint 30 hari.
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <UpgradeModal
        open={payOpen}
        kind="essay"
        sessionId={essayId}
        preferSprint={preferSprint}
        onClose={() => setPayOpen(false)}
        onPaid={() => void afterPaid()}
      />

      {historyOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <div>
                <p className="text-[13.5px] font-semibold text-carbon">Riwayat Cek Esai</p>
                <p className="text-[11px] text-zinc-400">{history.length} evaluasi tersimpan</p>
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
                <p className="mt-8 text-center text-[12.5px] text-zinc-400">
                  Belum ada riwayat. Nilai esai pertamamu untuk menyimpan hasilnya.
                </p>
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
                          <span className="tnum font-serif text-[15px] font-semibold text-cobalt">{item.score}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {item.essayType} · {shortDate(item.createdAt)}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-[10.5px] text-zinc-400">
                          {item.unlocked ? (
                            <>
                              <IconCheck className="h-3 w-3 text-emerald" /> Analisis lengkap
                            </>
                          ) : (
                            <>
                              <IconLock className="h-3 w-3" /> Skor ringkas
                            </>
                          )}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="btn-ghost w-full"
              >
                Tutup <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
