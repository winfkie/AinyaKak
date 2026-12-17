"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  ESSAY_TYPES,
  MAX_WORDS,
  MIN_WORDS,
  SCHOLARSHIPS,
  type EssayAnalysis,
  type EssayType,
  type Scholarship,
} from "@/lib/types";
import { IconArrowRight, IconCheck, IconChevronDown, IconFileText, IconLock, IconX } from "./icons";
import { UpgradeModal } from "./UpgradeModal";
import { EngineBadge, Meter, ScoreRing, SectionLabel, Spinner } from "./ui";

const DRAFT_KEY = "esaid:essay-draft";
/** ID esai tamu yang menunggu dipindahkan ke akun setelah login. */
const GUEST_KEY = "esaid:guest-essays";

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
  const [intent, setIntent] = useState<"session" | "sprint" | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const searchParams = useSearchParams();
  const [activeDim, setActiveDim] = useState<string | null>(null);
  const [collapsedNotes, setCollapsedNotes] = useState<number[]>([]);
  const [rewriteOpen, setRewriteOpen] = useState(true);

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

  const claimGuestEssays = useCallback(async () => {
    let ids: string[] = [];
    try {
      const raw = window.sessionStorage.getItem(GUEST_KEY);
      if (raw) ids = (JSON.parse(raw) as string[]).filter((value) => typeof value === "string");
    } catch {
      // sessionStorage tidak tersedia — tidak ada yang perlu dipindahkan
    }

    try {
      const data = await postJson<{ claimed: number }>("/api/essay/claim", { essayIds: ids });
      window.sessionStorage.removeItem(GUEST_KEY);
      if (data.claimed > 0) {
        setNotice("Hasil evaluasi sebelum masuk sudah disimpan ke riwayat akunmu.");
        void refreshAccount();
      }
    } catch {
      // gagal sesaat: biarkan data tamu, coba lagi saat halaman dibuka berikutnya
    }
  }, [refreshAccount]);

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
    if (!signedIn) return;
    try {
      if (!window.sessionStorage.getItem(GUEST_KEY)) return;
    } catch {
      return;
    }
    void claimGuestEssays();
  }, [signedIn, claimGuestEssays]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ scholarship, essayType, text, essayId }));
    } catch {
      // penyimpanan penuh / mode privat
    }
  }, [ready, scholarship, essayType, text, essayId]);

  useEffect(() => {
    const upgrade = searchParams.get("upgrade");
    if (upgrade === "essay" || upgrade === "sprint" || upgrade === "session") {
      setPreferSprint(upgrade === "sprint");
      setIntent(upgrade === "session" ? "session" : upgrade === "sprint" ? "sprint" : undefined);
      setPayOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("upgrade");
      window.history.replaceState({}, "", url.toString());
    }
  }, [searchParams]);

  // Tombol "+ Isi Kuota / Upgrade" di navbar: buka modal tanpa reload saat sudah di /esai.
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
      if (!data.signedIn) {
        try {
          const raw = window.sessionStorage.getItem(GUEST_KEY);
          const list = raw ? (JSON.parse(raw) as string[]) : [];
          const newId = data.essayId;
          if (newId && !list.includes(newId)) list.push(newId);
          window.sessionStorage.setItem(GUEST_KEY, JSON.stringify(list.slice(-5)));
        } catch {
          // penyimpanan penuh / mode privat
        }
      }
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
  const isSprint = quota?.plan === "sprint";
  /** Badge kuota: status akun sebenarnya, bukan label tamu. */
  const quotaLabel = !signedIn
    ? "Gratis dicoba"
    : canUseCredit
      ? isSprint
        ? `Sprint · ${remaining} esai`
        : `${remaining} kuota esai`
      : quota?.freeEssayUsed
        ? "Kuota habis"
        : "1 esai gratis";
  const quotaTone = canUseCredit
    ? "border-emerald/20 bg-emerald-soft text-emerald-deep"
    : !signedIn
      ? ""
      : quota?.freeEssayUsed
        ? "border-crimson/20 bg-crimson-soft text-crimson"
        : "border-emerald/20 bg-emerald-soft text-emerald-deep";

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <section className="card self-start p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Evaluasi esai</p>
            <h1 className="mt-1.5 font-serif text-[26px] leading-tight tracking-tight text-carbon">
              Esaimu dinilai per paragraf.
            </h1>
          </div>
          {ready ? (
            <span className={`chip shrink-0 ${quotaTone}`}>{quotaLabel}</span>
          ) : (
            <span aria-hidden className="chip shrink-0 opacity-0">
              &nbsp;
            </span>
          )}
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
            className="font-medium text-emerald-700 transition hover:text-emerald-deep"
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
          <p className="mt-3 rounded-lg border border-emerald/15 bg-emerald-soft px-3 py-2 text-[12px] text-emerald-deep">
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

      <section className="card self-start overflow-hidden">
        {!analysis ? (
          <div className="flex h-full min-h-[360px] flex-col items-center justify-center px-6 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-emerald/15 bg-emerald-soft text-emerald-700">
              <IconFileText className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-serif text-lg font-semibold text-carbon">Panel skor menunggu esaimu</h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
              Skor 0–100, rincian lima dimensi, catatan per paragraf, dan draf rewrite muncul di sini.
            </p>
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="eyebrow">Laporan penilaian</p>
                <h2 className="mt-1 font-serif text-[19px] leading-tight text-carbon">{analysis.band}</h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">{analysis.headline}</p>
              </div>
              <ScoreRing score={analysis.score} size={92} />
            </div>

            <div className="mt-4 space-y-1.5 border-t border-line pt-3.5">
              {analysis.summary.map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="text-[12px] leading-relaxed text-zinc-600">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="mt-4">
              <SectionLabel>Rincian dimensi</SectionLabel>
              <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2 sm:[&>*:last-child]:col-span-2">
                {analysis.breakdown.map((item) => {
                  const active = activeDim === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveDim(active ? null : item.label)}
                      className={`block w-full rounded-lg px-1.5 py-1 text-left transition ${
                        active ? "bg-emerald-soft ring-1 ring-inset ring-emerald/20" : "hover:bg-canvas"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className={`truncate font-medium ${active ? "text-emerald-deep" : "text-zinc-700"}`}>
                          {item.label}
                        </span>
                        <span className="tnum shrink-0 font-semibold text-carbon">{item.score}</span>
                      </div>
                      <div className="mt-1">
                        <Meter value={item.score} tone="emerald" />
                      </div>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const selected = analysis.breakdown.find((item) => item.label === activeDim);
                if (!selected) return null;
                return (
                  <div className="mt-2.5 rounded-xl border border-emerald/15 bg-emerald-soft p-3">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-deep">
                      {selected.label} · {selected.score}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-zinc-600">
                      {selected.note || "Catatan dimensi ini tersedia setelah kamu membuka akses sesi."}
                    </p>
                  </div>
                );
              })()}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
              <EngineBadge engine={analysis.meta.engine} model={analysis.meta.model} />
              {unlocked ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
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
                    {analysis.paragraphNotes.map((note, index) => {
                      const open = !collapsedNotes.includes(index);
                      return (
                        <article key={`${index}-${note.weakness.slice(0, 12)}`} className="rounded-xl border border-line p-3">
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() =>
                              setCollapsedNotes((list) =>
                                list.includes(index) ? list.filter((value) => value !== index) : [...list, index],
                              )
                            }
                            className="flex w-full items-center justify-between gap-2 text-left"
                          >
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                              Paragraf {index + 1}
                            </span>
                            <span className="flex items-center gap-1.5">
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
                              <IconChevronDown
                                className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition ${open ? "rotate-180" : ""}`}
                              />
                            </span>
                          </button>
                          {open ? (
                            <>
                              <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-600">{note.weakness}</p>
                              <p className="mt-1 text-[12px] leading-relaxed text-emerald-700">
                                <span className="font-semibold">Saran:</span> {note.suggestion}
                              </p>
                            </>
                          ) : null}
                        </article>
                      );
                    })}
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
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <SectionLabel>Draf rewrite</SectionLabel>
                    <button
                      type="button"
                      aria-expanded={rewriteOpen}
                      onClick={() => setRewriteOpen((value) => !value)}
                      className="mb-3 inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:border-emerald/30"
                    >
                      {rewriteOpen ? "Sembunyikan" : "Tampilkan draf"}
                      <IconChevronDown
                        className={`h-3.5 w-3.5 transition ${rewriteOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3.5">
                    <p className="text-[12px] font-semibold text-carbon">{analysis.rewrite.title}</p>
                    {rewriteOpen ? (
                      <>
                        <div className="mt-2 space-y-2.5">
                          {analysis.rewrite.paragraphs.map((paragraph, index) => (
                            <div key={index}>
                              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-400">
                                Paragraf {index + 1}
                              </p>
                              <p className="mt-0.5 text-[12px] leading-relaxed text-zinc-600">{paragraph}</p>
                            </div>
                          ))}
                        </div>
                        <p className="mt-2 text-[11px] italic text-zinc-400">{analysis.rewrite.closingNote}</p>
                      </>
                    ) : (
                      <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                        {analysis.rewrite.paragraphs.length} paragraf draf tersembunyi. Tekan Tampilkan draf untuk
                        membaca ulang.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3.5">
                <div className="rounded-xl border border-emerald/20 bg-emerald-soft p-3.5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-emerald-700 ring-1 ring-inset ring-emerald/15">
                      <IconLock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold leading-snug text-carbon">
                        Buka analisis detail per paragraf &amp; draf rewrite
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                        {rupiah(15_000)} untuk sesi ini, atau Sprint 30 hari untuk 10 esai + 6 wawancara.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreferSprint(false);
                      setPayOpen(true);
                    }}
                    className="btn-primary mt-2.5 w-full py-2.5 text-[12.5px]"
                  >
                    Buka analisis <IconArrowRight className="h-3.5 w-3.5" />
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
        intent={intent}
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
                        className="w-full rounded-xl border border-line p-3 text-left transition hover:border-emerald/30 hover:bg-emerald-soft/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-carbon">{item.scholarship}</span>
                          <span className="tnum font-serif text-[15px] font-semibold text-emerald-700">{item.score}</span>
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
