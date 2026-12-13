"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, getJson, postJson } from "@/lib/client";
import type { OrderProduct, OrderStatus, OrderView } from "@/lib/types";
import { PRICE_IDR } from "@/lib/types";
import { IconAlert, IconCheck, IconLock, IconRefresh, IconX } from "./icons";
import { CopyButton, Spinner, StatusPill } from "./ui";

interface CreateResponse {
  ok: boolean;
  configured: boolean;
  demoMode: boolean;
  missing: string[];
  instructions: string[];
  payload: Record<string, unknown>;
  order: OrderView;
  endpoint: string;
  webhookConfigured: boolean;
  chargeError?: string;
  message?: string;
}

interface StatusResponse {
  ok: boolean;
  status: OrderStatus;
  paid: boolean;
  unlockToken?: string;
  demoMode: boolean;
  remoteError?: string;
}

interface PaymentModalProps {
  open: boolean;
  product: OrderProduct;
  sessionId?: string;
  onClose: () => void;
  onPaid: (token: string) => void;
}

const PRODUCT_LABEL: Record<OrderProduct, string> = {
  essay: "Analisis Lengkap Esai",
  interview: "Sesi Wawancara Penuh",
};

export function PaymentModal({ open, product, sessionId, onClose, onPaid }: PaymentModalProps) {
  const [create, setCreate] = useState<CreateResponse | null>(null);
  const [status, setStatus] = useState<OrderStatus>("PENDING");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const handlePaid = useCallback(
    (token: string) => {
      setPaid(true);
      setStatus("PAID");
      onPaid(token);
    },
    [onPaid],
  );

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);
    setCreate(null);
    setError(null);
    setNotice(null);
    setPaid(false);
    setStatus("PENDING");
    setCheckedAt(null);

    postJson<CreateResponse>("/api/payment/create", { product, sessionId })
      .then((data) => {
        if (cancelled) return;
        setCreate(data);
        setStatus(data.order.status);
        if (data.chargeError) setNotice(data.chargeError);
        else if (data.message) setNotice(data.message);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === "AUTH_REQUIRED") {
          const hash = window.location.hash || "#workspace";
          const tabQuery = hash === "#wawancara" ? "?upgrade=interview" : hash === "#workspace" ? "?upgrade=essay" : "";
          const back = `${window.location.pathname}${tabQuery}${hash}`;
          window.location.href = `/login?redirect=${encodeURIComponent(back)}`;
          return;
        }
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, product, sessionId]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !create || paid) return;

    const orderId = create.order.id;
    const timer = setInterval(async () => {
      try {
        const data = await getJson<StatusResponse>(`/api/payment/status?orderId=${encodeURIComponent(orderId)}`);
        setCheckedAt(new Date().toLocaleTimeString("id-ID"));
        if (data.status) setStatus(data.status);
        if (data.paid && data.unlockToken) handlePaid(data.unlockToken);
      } catch {
        /* biarkan polling berikutnya mencoba */
      }
    }, 3500);

    return () => clearInterval(timer);
  }, [open, create, paid, handlePaid]);

  async function checkStatus() {
    if (!create) return;
    setChecking(true);
    setError(null);
    try {
      const data = await getJson<StatusResponse>(`/api/payment/status?orderId=${encodeURIComponent(create.order.id)}`);
      setCheckedAt(new Date().toLocaleTimeString("id-ID"));
      if (data.status) setStatus(data.status);
      if (data.remoteError) setNotice(`Cek ke Sumopod gagal: ${data.remoteError}`);
      if (data.paid && data.unlockToken) handlePaid(data.unlockToken);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  async function simulate() {
    if (!create) return;
    setSimulating(true);
    setError(null);
    try {
      const data = await postJson<{ unlockToken?: string; error?: string }>("/api/payment/simulate", {
        orderId: create.order.id,
      });
      if (data.unlockToken) handlePaid(data.unlockToken);
      else setError("Order sudah PAID tetapi token unlock tidak ditemukan.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSimulating(false);
    }
  }

  if (!open) return null;

  const order = create?.order;
  const qrString = order?.qrString;
  const qrUrl = order?.qrUrl;
  const qrImage =
    qrUrl ??
    (qrString
      ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(qrString)}`
      : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Pembayaran QRIS"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="scroll-thin relative max-h-[93vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-lift sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white/95 px-6 py-5 backdrop-blur">
          <div>
            <p className="eyebrow">Pembayaran QRIS</p>
            <h2 className="mt-1 font-serif text-xl font-semibold text-ink">{PRODUCT_LABEL[product]}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Sekali bayar · akses langsung terbuka setelah pembayaran terverifikasi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="flex items-center justify-between rounded-xl bg-canvas px-4 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total</p>
              <p className="font-serif text-2xl font-semibold text-ink">
                Rp{PRICE_IDR.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Order</p>
              <p className="font-mono text-xs text-slate-600">{order?.id ?? "…"}</p>
            </div>
          </div>

          {paid ? (
            <div className="rounded-2xl border border-emerald/20 bg-emerald/[0.06] p-5 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald text-white">
                <IconCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-serif text-lg font-semibold text-ink">Pembayaran diterima</h3>
              <p className="mt-1 text-sm text-slate-600">
                Kunci konten sudah dibuka. Status order: PAID.
              </p>
              <button type="button" onClick={onClose} className="btn-primary mt-4 w-full">
                Lanjut
              </button>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center gap-3 py-10 text-sm text-slate-500">
              <Spinner className="h-6 w-6 text-navy" />
              Menyiapkan order…
            </div>
          ) : error && !create ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="flex items-center gap-2 font-semibold">
                <IconAlert className="h-4 w-4" /> Gagal membuat order
              </p>
              <p className="mt-1 text-red-600">{error}</p>
            </div>
          ) : create ? (
            <>
              {qrImage ? (
                <div className="rounded-2xl border border-slate-200 p-4 text-center">
                  <p className="mb-3 text-sm font-semibold text-ink">Scan QRIS untuk membayar</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrImage}
                    alt="Kode QRIS pembayaran"
                    className="mx-auto h-[210px] w-[210px] rounded-xl border border-slate-100 bg-white object-contain p-2"
                  />
                  <p className="mt-2 text-[11px] text-slate-500">
                    Berlaku untuk satu transaksi. Nominal harus tepat Rp{PRICE_IDR.toLocaleString("id-ID")}.
                  </p>
                  {qrString ? (
                    <div className="mt-3 text-left">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Payload QRIS
                        </span>
                        <CopyButton value={qrString} />
                      </div>
                      <pre className="scroll-thin max-h-24 overflow-auto rounded-lg bg-slate-50 p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                        {qrString}
                      </pre>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <IconAlert className="h-4 w-4" />
                    {create.configured ? "QRIS belum dibuat oleh Sumopod" : "Sumopod belum dikonfigurasi"}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-amber-800">
                    {create.configured
                      ? "Order sudah dibuat, tetapi respons Sumopod tidak berisi QR. Periksa kredensial, endpoint, dan format respons akunmu."
                      : "Aplikasi tetap berjalan. Order dibuat dalam mode pratinjau dan payload transaksi di bawah adalah yang akan dikirim ke Sumopod."}
                  </p>

                  {create.missing.length > 0 ? (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                        Variabel belum diisi
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {create.missing.map((item) => (
                          <code
                            key={item}
                            className="rounded-md bg-white/80 px-2 py-1 font-mono text-[11px] text-amber-900 ring-1 ring-inset ring-amber-200"
                          >
                            {item}
                          </code>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <ol className="mt-3 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed text-amber-900">
                    {create.instructions.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {notice ? (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-[12px] leading-relaxed text-slate-600">
                  {notice}
                </p>
              ) : null}

              {error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>
              ) : null}

              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <StatusPill status={status} />
                  <span className="text-[11px] text-slate-500">
                    {checkedAt ? `Dicek ${checkedAt}` : "Menunggu pembayaran"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={checkStatus}
                  disabled={checking}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  {checking ? <Spinner className="h-3.5 w-3.5" /> : <IconRefresh className="h-3.5 w-3.5" />}
                  Cek status
                </button>
              </div>

              {create.demoMode ? (
                <button
                  type="button"
                  onClick={simulate}
                  disabled={simulating}
                  className="btn-accent w-full"
                >
                  {simulating ? <Spinner /> : <IconLock className="h-4 w-4" />}
                  Simulasikan Pembayaran (Demo)
                </button>
              ) : null}

              <details className="group rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 [&::-webkit-details-marker]:hidden">
                  Payload transaksi (JSON)
                  <span className="font-mono text-[10px] font-normal text-slate-400 group-open:hidden">
                    buka
                  </span>
                </summary>
                <pre className="scroll-thin mt-2.5 max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-700">
                  {JSON.stringify(create.payload, null, 2)}
                </pre>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] text-slate-400">POST {create.endpoint}</p>
                  <CopyButton value={JSON.stringify(create.payload, null, 2)} label="Salin JSON" />
                </div>
              </details>

              <p className="text-center text-[11px] leading-relaxed text-slate-500">
                Status diperbarui otomatis tiap 3,5 detik. Webhook:{" "}
                <span className="font-mono">/api/webhook/sumopod</span>
                {create.webhookConfigured ? " · secret terpasang" : " · secret belum diisi"}
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
