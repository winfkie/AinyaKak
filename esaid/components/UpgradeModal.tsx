"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getJson, postJson, ApiError } from "@/lib/client";
import { notifyAccountChanged, rupiah } from "@/lib/account";
import { PRICE_SESSION, PRICE_SPRINT } from "@/lib/types";
import { IconCheck, IconLock, IconX } from "./icons";
import { CopyButton, Spinner } from "./ui";

type Choice = "session" | "sprint";
type Stage = "choose" | "pay" | "done";

interface CreatedOrder {
  id: string;
  amount: number;
  qrString?: string;
  qrUrl?: string;
  status: string;
}

interface CreateResponse {
  ok: boolean;
  order: CreatedOrder;
  demoMode: boolean;
  configured: boolean;
  message?: string;
}

interface StatusResponse {
  ok: boolean;
  orderId: string;
  status: string;
  paid: boolean;
  qrString?: string;
  qrUrl?: string;
  demoMode: boolean;
}

export function UpgradeModal({
  open,
  kind,
  sessionId,
  preferSprint = false,
  intent,
  onClose,
  onPaid,
}: {
  open: boolean;
  kind: "essay" | "interview";
  sessionId?: string;
  preferSprint?: boolean;
  /** Paket yang sudah dipilih user sebelum modal dibuka (mis. dari beranda). */
  intent?: Choice;
  onClose: () => void;
  onPaid: (orderId: string) => void;
}) {
  const initialChoice: Choice =
    intent ?? (sessionId && !preferSprint ? "session" : "sprint");
  const [choice, setChoice] = useState<Choice>(initialChoice);
  /** Sub-pilihan Unlock Sesi Ini (Cek Esai / Simulasi Wawancara) tanpa pindah halaman. */
  const [sessionTarget, setSessionTarget] = useState<"essay" | "interview" | null>(null);
  const [stage, setStage] = useState<Stage>("choose");
  const [order, setOrder] = useState<CreatedOrder | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paidRef = useRef(false);

  const reset = useCallback(() => {
    setChoice(initialChoice);
    setSessionTarget(null);
    setStage("choose");
    setOrder(null);
    setDemoMode(false);
    setBusy(false);
    setError(null);
    paidRef.current = false;
  }, [initialChoice]);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) reset();
    wasOpen.current = open;
  }, [open, reset]);

  const finish = useCallback(
    (orderId: string) => {
      if (paidRef.current) return;
      paidRef.current = true;
      setStage("done");
      notifyAccountChanged();
      window.setTimeout(() => {
        onPaid(orderId);
        onClose();
      }, 1100);
    },
    [onClose, onPaid],
  );

  const checkStatus = useCallback(
    async (orderId: string, silent = true) => {
      try {
        const data = await getJson<StatusResponse>(`/api/payment/status?orderId=${encodeURIComponent(orderId)}`);
        if (data.paid) {
          finish(orderId);
          return;
        }
        if (!silent) setError("Pembayaran belum terdeteksi. Selesaikan pemindaian lalu coba lagi.");
      } catch {
        if (!silent) setError("Status pembayaran belum bisa dicek. Coba lagi.");
      }
    },
    [finish],
  );

  const checkRef = useRef(checkStatus);
  useEffect(() => {
    checkRef.current = checkStatus;
  }, [checkStatus]);

  const orderId = order?.id;

  useEffect(() => {
    if (!open || stage !== "pay" || !orderId || paidRef.current) return;
    const timer = window.setInterval(() => {
      if (!paidRef.current) void checkRef.current(orderId);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, stage, orderId]);

  const effectiveKind: "essay" | "interview" =
    choice === "session" && !sessionId ? sessionTarget ?? kind : kind;
  const sessionNeedsTarget = choice === "session" && !sessionId && !sessionTarget;

  async function pay() {
    if (busy || sessionNeedsTarget) return;
    setBusy(true);
    setError(null);
    try {
      const data = await postJson<CreateResponse>("/api/payment/create", {
        product: choice,
        kind: effectiveKind,
        sessionId,
      });
      setOrder(data.order);
      setDemoMode(data.demoMode);
      setStage("pay");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        try {
          const me = await getJson<{ signedIn?: boolean }>("/api/account");
          if (me.signedIn !== false) {
            const retry = await postJson<CreateResponse>("/api/payment/create", {
              product: choice,
              kind: effectiveKind,
              sessionId,
            });
            setOrder(retry.order);
            setDemoMode(retry.demoMode);
            setStage("pay");
            return;
          }
        } catch {
          /* lanjut ke pengalihan login */
        }
        const target = window.location.pathname === "/" ? "/esai" : window.location.pathname;
        const redirect = `${target}?upgrade=${choice}`;
        window.location.href = `/login?redirect=${encodeURIComponent(redirect)}`;
        return;
      }
      setError(err instanceof Error ? err.message : "Pembayaran belum bisa dimulai.");
    } finally {
      setBusy(false);
    }
  }

  async function simulate() {
    if (!order || busy) return;
    setBusy(true);
    setError(null);
    try {
      await postJson<{ ok: boolean }>("/api/payment/simulate", { orderId: order.id });
      await checkStatus(order.id, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulasi pembayaran gagal.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const qrPayload = order?.qrString ?? (order && demoMode ? order.id : null);
  const qrSrc = order?.qrUrl
    ? order.qrUrl
    : qrPayload
      ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qrPayload)}`
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-title"
        className="relative w-full max-w-lg overflow-hidden rounded-t-2xl border border-line bg-white shadow-lift sm:rounded-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-carbon"
        >
          <IconX className="h-4 w-4" />
        </button>

        <div className="max-h-[86vh] overflow-y-auto scroll-thin px-5 pb-5 pt-6 sm:px-6">
          {stage === "done" ? (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald/10 text-emerald">
                <IconCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-4 font-serif text-xl font-semibold text-carbon">Akses terbuka</h2>
              <p className="mt-1.5 max-w-xs text-[13px] text-muted">
                Pembayaran terverifikasi. Analisis lengkap dan riwayatmu sudah aktif di halaman ini.
              </p>
            </div>
          ) : (
            <>
              <p className="eyebrow">{kind === "essay" ? "Buka analisis esai" : "Buka sesi wawancara"}</p>
              <h2 id="upgrade-title" className="mt-2 font-serif text-[22px] leading-tight tracking-tight text-carbon">
                {stage === "choose" ? "Pilih akses yang kamu butuhkan" : "Selesaikan pembayaran"}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                {stage === "choose"
                  ? "Sekali bayar untuk sesi ini, atau ambil paket bulanan untuk latihan berkali-kali."
                  : "Pindai QRIS dengan aplikasi bank atau e-wallet. Halaman ini terbuka otomatis setelah pembayaran terverifikasi."}
              </p>

              {stage === "choose" ? (
                <div className="mt-5 space-y-3">
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={choice === "session"}
                    onClick={() => setChoice("session")}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") setChoice("session");
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-4 text-left transition ${
                      choice === "session"
                        ? "border-cobalt bg-cobalt-soft/60 ring-1 ring-cobalt"
                        : "border-line bg-white hover:border-cobalt/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13.5px] font-semibold text-carbon">Unlock Sesi Ini</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-muted">
                          Sekali bayar untuk satu sesi penuh, termasuk analisis detail
                          {kind === "interview" ? " dan laporan penilaian" : " dan draf rewrite"}.
                        </p>
                      </div>
                      <span className="shrink-0 font-serif text-[17px] font-semibold text-carbon">
                        {rupiah(PRICE_SESSION)}
                      </span>
                    </div>

                    {!sessionId ? (
                      <div className="mt-3 rounded-lg border border-line bg-canvas/70 p-2.5">
                        <p className="text-[11px] font-medium text-muted">Buka sesi untuk:</p>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            aria-pressed={choice === "session" && sessionTarget === "essay"}
                            onClick={(event) => {
                              event.stopPropagation();
                              setChoice("session");
                              setSessionTarget("essay");
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-[11.5px] font-semibold transition ${
                              choice === "session" && sessionTarget === "essay"
                                ? "border-cobalt bg-white text-cobalt ring-1 ring-cobalt"
                                : "border-line bg-white text-carbon hover:border-cobalt/40 hover:text-cobalt"
                            }`}
                          >
                            Cek Esai
                          </button>
                          <button
                            type="button"
                            aria-pressed={choice === "session" && sessionTarget === "interview"}
                            onClick={(event) => {
                              event.stopPropagation();
                              setChoice("session");
                              setSessionTarget("interview");
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-[11.5px] font-semibold transition ${
                              choice === "session" && sessionTarget === "interview"
                                ? "border-cobalt bg-white text-cobalt ring-1 ring-cobalt"
                                : "border-line bg-white text-carbon hover:border-cobalt/40 hover:text-cobalt"
                            }`}
                          >
                            Simulasi Wawancara
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => setChoice("sprint")}
                    className={`relative w-full rounded-xl border p-4 text-left transition ${
                      choice === "sprint"
                        ? "border-cobalt bg-cobalt-soft/60 ring-1 ring-cobalt"
                        : "border-line bg-white hover:border-zinc-300"
                    }`}
                  >
                    <span className="absolute -top-2.5 right-3 rounded-full bg-cobalt px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white">
                      Paling hemat
                    </span>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13.5px] font-semibold text-carbon">Paket Sprint 1 Bulan</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-muted">
                          10× evaluasi esai lengkap + rewrite, 6 sesi wawancara penuh (7 pertanyaan + laporan), semua jenis beasiswa. Aktif 30
                          hari.
                        </p>
                      </div>
                      <span className="shrink-0 font-serif text-[17px] font-semibold text-carbon">
                        {rupiah(PRICE_SPRINT)}
                      </span>
                    </div>
                    {sessionId ? (
                      <p className="mt-2 text-[11px] font-medium text-cobalt">Termasuk membuka sesi ini sekarang.</p>
                    ) : null}
                  </button>

                  {error ? (
                    <p className="rounded-lg border border-crimson/20 bg-crimson-soft px-3 py-2 text-[12px] text-crimson">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={pay}
                    disabled={busy || sessionNeedsTarget}
                    className="btn-primary w-full"
                  >
                    {busy ? <Spinner /> : <IconLock className="h-4 w-4" />}
                    Lanjut ke pembayaran QRIS
                  </button>
                  <p className="text-center text-[10.5px] text-zinc-400">
                    {sessionNeedsTarget
                      ? "Pilih dulu mau membuka sesi Cek Esai atau Simulasi Wawancara."
                      : "Pembayaran aman lewat QRIS. Akses menempel ke akunmu, bukan perangkat."}
                  </p>
                </div>
              ) : (
                <div className="mt-5">
                  <div className="flex flex-col items-center rounded-xl border border-line bg-canvas p-4">
                    {qrSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={qrSrc} alt="QRIS pembayaran" className="h-[196px] w-[196px] rounded-lg bg-white p-1" />
                    ) : (
                      <div className="grid h-[196px] w-[196px] place-items-center rounded-lg bg-white text-[12px] text-zinc-400">
                        Menyiapkan QRIS…
                      </div>
                    )}
                    <p className="mt-3 font-serif text-[20px] font-semibold text-carbon">
                      {rupiah(order?.amount ?? (choice === "sprint" ? PRICE_SPRINT : PRICE_SESSION))}
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {choice === "sprint" ? "Paket Sprint 1 Bulan" : "Unlock Sesi Ini"}
                    </p>
                    {order ? (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="font-mono text-[10.5px] text-zinc-400">{order.id}</span>
                        <CopyButton value={order.id} label="Salin" />
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-center gap-2 text-[12px] text-muted">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cobalt" />
                    Menunggu pembayaran terverifikasi
                  </div>

                  {error ? (
                    <p className="mt-3 rounded-lg border border-crimson/20 bg-crimson-soft px-3 py-2 text-[12px] text-crimson">
                      {error}
                    </p>
                  ) : null}

                  <div className="mt-4 space-y-2">
                    <button
                      type="button"
                      onClick={() => order && void checkStatus(order.id, false)}
                      disabled={busy || !order}
                      className="btn-primary w-full"
                    >
                      {busy ? <Spinner /> : null}
                      Saya sudah bayar, cek status
                    </button>
                    {demoMode ? (
                      <button type="button" onClick={simulate} disabled={busy} className="btn-ghost w-full">
                        Simulasikan pembayaran berhasil
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setStage("choose")}
                      className="w-full text-center text-[11.5px] font-medium text-zinc-400 transition hover:text-carbon"
                    >
                      Ubah pilihan paket
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
