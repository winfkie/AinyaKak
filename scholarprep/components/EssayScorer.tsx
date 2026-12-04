"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { postJson } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SAMPLE_ESSAY } from "@/lib/samples";
import { ESSAY_TYPES, MIN_ESSAY_CHARS, SCHOLARSHIPS } from "@/lib/types";
import type { EssayAnalysis, EssayType, Scholarship } from "@/lib/types";
import { PaymentModal } from "./PaymentModal";
import {
  CopyButton,
  EmptyHint,
  EngineBadge,
  Meter,
  ScoreRing,
  SectionLabel,
  Spinner,
} from "./ui";
import {
  IconAlert,
  IconCheck,
  IconChevronDown,
  IconFileText,
  IconLock,
  IconSparkles,
} from "./icons";

interface AnalyzeResponse {
  ok: boolean;
  analysis: EssayAnalysis;
  warning?: string;
}

const ESSAY_DRAFT_KEY = "scholarprep:essay-draft";

const SEVERITY_STYLE: Record<string, string> = {
  tinggi: "bg-red-50 text-red-700 ring-red-200",
  sedang: "bg-amber-50 text-amber-700 ring-amber-200",
  rendah: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function EssayScorer() {
  const [scholarship, setScholarship] = useState<Scholarship>("LPDP");
  const [essayType, setEssayType] = useState<EssayType>("Motivation Letter");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<EssayAnalysis | null>(null);
  const [analyzedWords, setAnalyzedWords] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [premium, setPremium] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ESSAY_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as Record<string, unknown>;
      if (typeof draft.text === "string" && draft.text) setText(draft.text);
      if (typeof draft.scholarship === "string" && SCHOLARSHIPS.includes(draft.scholarship as Scholarship)) {
        setScholarship(draft.scholarship as Scholarship);
      }
      if (typeof draft.essayType === "string" && ESSAY_TYPES.includes(draft.essayType as EssayType)) {
        setEssayType(draft.essayType as EssayType);
      }
      if (draft.analysis && typeof draft.analysis === "object") {
        setAnalysis(draft.analysis as EssayAnalysis);
        if (typeof draft.analyzedWords === "number") setAnalyzedWords(draft.analyzedWords);
        // Status buka dikunci ulang: hanya /api/payment/access yang boleh membukanya.
        if (new URLSearchParams(window.location.search).get("upgrade") === "essay") {
          window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
          setPayOpen(true);
        }
      }
    } catch {
      /* draf rusak: abaikan */
    }
  }, []);

  async function loadAccess() {
    try {
      const res = await fetch("/api/payment/access", { cache: "no-store" });
      const data = (await res.json()) as { essay?: boolean };
      const paid = Boolean(data?.essay);
      setPremium(paid);
      setUnlocked(paid);
    } catch {
      /* tamu atau jaringan gagal: tetap terkunci */
      setPremium(false);
    }
  }

  useEffect(() => {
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
    if (!text) return;
    try {
      localStorage.setItem(
        ESSAY_DRAFT_KEY,
        JSON.stringify({ scholarship, essayType, text, analysis, analyzedWords, unlocked }),
      );
    } catch {
      /* kuota penuh: abaikan */
    }
  }, [scholarship, essayType, text, analysis, analyzedWords, unlocked]);

  const chars = text.trim().length;
  const wordCount = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);
  const ready = chars >= MIN_ESSAY_CHARS;

  async function analyze() {
    if (!ready || loading) return;

    setLoading(true);
    setError(null);
    setUnlocked(premium);

    try {
      const data = await postJson<AnalyzeResponse>("/api/essay/analyze", {
        scholarship,
        essayType,
        text,
      });
      setAnalysis(data.analysis);
      setAnalyzedWords(wordCount);
      if (window.innerWidth < 1024) {
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      {/* ------------------------------- form ------------------------------- */}
      <section className="card p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#EEF2FA] to-white text-navy ring-1 ring-inset ring-navy/10">
              <IconFileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">Form penilaian esai</h2>
              <p className="text-xs text-slate-500">Satu esai, satu penilaian jujur.</p>
            </div>
          </div>
          <span className="step">01</span>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scholarship" className="label">
                Jenis beasiswa
              </label>
              <div className="relative">
                <select
                  id="scholarship"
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
              <label htmlFor="essayType" className="label">
                Jenis esai
              </label>
              <div className="relative">
                <select
                  id="essayType"
                  value={essayType}
                  onChange={(event) => setEssayType(event.target.value as EssayType)}
                  className="field appearance-none pr-9"
                >
                  {ESSAY_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <IconChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>

          <div>
            <div className="label">
              <label htmlFor="essay">Teks esai</label>
              <span className="font-mono text-[11px] font-normal text-slate-400">
                {wordCount} kata · {chars} karakter
              </span>
            </div>
            <textarea
              id="essay"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={13}
              spellCheck={false}
              placeholder={`Tempel esai ${essayType.toLowerCase()} untuk ${scholarship} di sini.\n\nMinimal ${MIN_ESSAY_CHARS} karakter. Semakin spesifik esaimu, semakin tajam catatan panelis.`}
              className="field min-h-[248px] resize-y leading-relaxed"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className={`text-[11px] ${ready ? "text-slate-400" : "text-amber-600"}`}>
                {ready
                  ? "Siap dinilai."
                  : `Butuh ${Math.max(0, MIN_ESSAY_CHARS - chars)} karakter lagi.`}
              </p>
              <button
                type="button"
                onClick={() => setText(SAMPLE_ESSAY)}
                className="text-[11px] font-semibold text-navy underline-offset-2 hover:underline"
              >
                Muat contoh esai
              </button>
            </div>
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <button type="button" onClick={analyze} disabled={!ready || loading} className="btn-primary w-full py-3">
            {loading ? (
              <>
                <Spinner /> Panelis sedang membaca…
              </>
            ) : (
              <>
                <IconSparkles className="h-4 w-4" /> Nilai Esai Saya
              </>
            )}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-slate-400">
            Esai tidak disimpan permanen
          </p>
        </div>
      </section>

      {/* ------------------------------ result ------------------------------ */}
      <section ref={resultRef} className="card scroll-mt-24 p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Panel hasil</p>
            <h2 className="mt-1 font-serif text-lg font-semibold text-ink">Laporan penilaian</h2>
          </div>
          <span className="step">02</span>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="flex items-center gap-5">
              <div className="h-[136px] w-[136px] animate-pulse rounded-full bg-slate-100" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                <div className="h-6 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-10 animate-pulse rounded-lg bg-slate-100" />
            ))}
            <p className="text-center text-xs text-slate-400">Membaca struktur, bukti, dan relevansi beasiswa…</p>
          </div>
        ) : !analysis ? (
          <EmptyHint icon={<IconFileText className="h-5 w-5" />} title="Hasil penilaian muncul di sini">
            <p>
              Tempel esai di form sebelah, pilih beasiswa dan jenis esai, lalu jalankan penilaian. Skor
              total dan dua ringkasan terbuka gratis.
            </p>
            <ul className="mt-4 space-y-2 text-left text-[12.5px] text-slate-500">
              {[
                "Skor 0-100 dengan 5 dimensi penilaian",
                "Catatan kelemahan per paragraf",
                "Draf perbaikan siap diedit",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                  {item}
                </li>
              ))}
            </ul>
          </EmptyHint>
        ) : (
          <div className="animate-fade-up space-y-6">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <ScoreRing score={analysis.score} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-navy px-2.5 py-1 text-[11px] font-semibold text-white">
                    {analysis.band}
                  </span>
                  <EngineBadge engine={analysis.meta.engine} model={analysis.meta.model} />
                </div>
                <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-ink">
                  {analysis.headline}
                </h3>
                <p className="mt-1 text-[11px] text-slate-500">
                  {scholarship} · {essayType} · {analyzedWords} kata · {analysis.meta.latencyMs} ms
                </p>
              </div>
            </div>

            {analysis.meta.engine === "fallback" && analysis.meta.note ? (
              <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[12px] leading-relaxed text-amber-800">
                <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{analysis.meta.note}</span>
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              {analysis.summary.map((item, index) => (
                <div
                  key={index}
                  className={`rounded-xl border p-3.5 ${
                    index === 0
                      ? "border-emerald/20 bg-emerald/[0.04]"
                      : "border-amber-200/70 bg-amber-50/50"
                  }`}
                >
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {index === 0 ? (
                      <IconCheck className="h-3.5 w-3.5 text-emerald" />
                    ) : (
                      <IconAlert className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    {index === 0 ? "Ringkasan 1 · Kekuatan" : "Ringkasan 2 · Risiko"}
                  </p>
                  <p className="text-[13px] leading-relaxed text-slate-700">{item}</p>
                </div>
              ))}
            </div>

            <div>
              <SectionLabel>Rincian skor</SectionLabel>
              <div className="space-y-3.5">
                {analysis.breakdown.map((dimension) => (
                  <div key={dimension.label}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-[13px] font-medium text-slate-700">{dimension.label}</span>
                      <span className="font-mono text-xs font-semibold text-ink">{dimension.score}</span>
                    </div>
                    <Meter
                      value={dimension.score}
                      tone={dimension.score >= 75 ? "emerald" : dimension.score >= 60 ? "navy" : "amber"}
                    />
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{dimension.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {unlocked ? (
              <p className="flex items-center gap-2 rounded-xl border border-emerald/20 bg-emerald/[0.06] px-3.5 py-2.5 text-[12px] font-semibold text-emerald">
                <IconCheck className="h-4 w-4" /> Analisis lengkap terbuka untuk esai ini.
              </p>
            ) : null}

            {/* --------------------- gated detail + rewrite -------------------- */}
            <div className="relative">
              <div
                className={
                  unlocked
                    ? "space-y-6"
                    : "pointer-events-none max-h-[500px] select-none space-y-6 overflow-hidden"
                }
                aria-hidden={!unlocked}
              >
                <div className={unlocked ? "space-y-6" : "locked space-y-6"}>
                  <div>
                    <SectionLabel>Analisis detail per paragraf</SectionLabel>
                    <div className="space-y-3">
                      {analysis.paragraphNotes.map((note) => (
                        <div key={`${note.paragraph}-${note.weakness.slice(0, 12)}`} className="rounded-xl border border-slate-200 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-ink">
                              <span className="grid h-5 w-5 place-items-center rounded-md bg-navy/10 font-mono text-[10px] text-navy">
                                {note.paragraph}
                              </span>
                              Paragraf {note.paragraph}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${SEVERITY_STYLE[note.severity] ?? SEVERITY_STYLE.sedang}`}
                            >
                              {note.severity}
                            </span>
                          </div>
                          {note.excerpt ? (
                            <p className="mt-2 border-l-2 border-slate-200 pl-2.5 text-[12px] italic leading-relaxed text-slate-500">
                              “{note.excerpt}”
                            </p>
                          ) : null}
                          <p className="mt-2 text-[12.5px] leading-relaxed text-slate-700">{note.weakness}</p>
                          <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-emerald">
                            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {note.suggestion}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <p className="eyebrow mb-2">Yang sudah kuat</p>
                      <ul className="space-y-1.5">
                        {analysis.strengths.map((item) => (
                          <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <p className="eyebrow mb-2">Yang berisiko</p>
                      <ul className="space-y-1.5">
                        {analysis.risks.map((item) => (
                          <li key={item} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-600">
                            <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-xl border border-navy/15 bg-navy/[0.02] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="eyebrow">Hasil perbaikan esai (rewrite)</p>
                        <h4 className="mt-1 font-serif text-base font-semibold text-ink">{analysis.rewrite.title}</h4>
                      </div>
                      <CopyButton
                        value={analysis.rewrite.paragraphs.join("\n\n")}
                        label="Salin draf"
                      />
                    </div>
                    <div className="mt-3 space-y-3">
                      {analysis.rewrite.paragraphs.map((paragraph, index) => (
                        <p key={index} className="text-[13px] leading-[1.75] text-slate-700">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                    <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
                      {analysis.rewrite.closingNote}
                    </p>
                  </div>
                </div>
              </div>

              {!unlocked ? (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-white/10 via-white/60 to-white px-3">
                  <div className="w-full max-w-sm rounded-[20px] border border-slate-200/80 bg-white/95 p-5 text-center shadow-lift backdrop-blur">
                    <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#2749A3] to-[#14275E] text-white shadow-navy">
                      <IconLock className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 font-serif text-lg font-semibold text-ink">
                      Analisis Detail &amp; Hasil Rewrite
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">Sekali bayar untuk esai ini</p>
                    <ul className="mt-3 space-y-1.5 text-left">
                      {[
                        "Catatan kelemahan tiap paragraf + cara memperbaikinya",
                        "Draf rewrite siap diedit, mempertahankan faktamu",
                        "Daftar risiko yang paling sering menggugurkan esai",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[12px] leading-relaxed text-slate-600">
                          <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <button type="button" onClick={() => setPayOpen(true)} className="btn-accent mt-4 w-full py-3">
                      Buka Analisis Lengkap — Rp25.000
                    </button>
                    <p className="mt-2 text-[11px] text-slate-400">QRIS · akses terbuka otomatis</p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </section>

      <PaymentModal
        open={payOpen}
        product="essay"
        onClose={() => setPayOpen(false)}
        onPaid={() => {
          setUnlocked(true);
          setPayOpen(false);
        }}
      />
    </div>
  );
}
