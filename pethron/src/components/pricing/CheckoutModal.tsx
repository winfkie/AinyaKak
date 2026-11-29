"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { setPlan } from "@/lib/store";
import type { Plan } from "@/lib/plans";

interface CheckoutModalProps {
  plan: Plan;
  onClose: () => void;
}

type Step = "form" | "creating" | "qr" | "paid";

interface QrisResponse {
  ok: boolean;
  sandboxMode?: boolean;
  orderId?: string;
  amount?: number;
  qrString?: string | null;
  qrImageUrl?: string | null;
  payload?: Record<string, unknown>;
  message?: string;
  error?: string;
  status?: string;
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export default function CheckoutModal({ plan, onClose }: CheckoutModalProps) {
  const { account, refresh } = useAuth();
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState(account?.name ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<QrisResponse | null>(null);
  const [status, setStatus] = useState<string>("PENDING");
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const paidRef = useRef(false);

  const createdAt = useMemo(() => Date.now(), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (step !== "qr") return;
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - createdAt) / 1000);
      setSecondsLeft(Math.max(0, 15 * 60 - elapsed));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, createdAt]);

  const markPaid = useCallback(() => {
    if (paidRef.current) return;
    paidRef.current = true;
    setPlan(plan.id);
    refresh();
    window.dispatchEvent(new CustomEvent("pethron:sessions-changed"));
    setStatus("PAID");
    setStep("paid");
  }, [plan.id, refresh]);

  const checkStatus = useCallback(
    async (orderId: string) => {
      setChecking(true);
      try {
        const response = await fetch(`/api/sumopod/check-status?orderId=${encodeURIComponent(orderId)}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as { ok: boolean; status?: string };
        if (data.ok && data.status) {
          setStatus(data.status);
          if (data.status === "PAID") markPaid();
        }
      } catch {
        // Ignore transient network errors
      } finally {
        setChecking(false);
      }
    },
    [markPaid],
  );

  useEffect(() => {
    if (step !== "qr" || !order?.orderId || order.sandboxMode) return;
    const interval = window.setInterval(() => {
      if (!paidRef.current) void checkStatus(order.orderId as string);
    }, 4500);
    return () => window.clearInterval(interval);
  }, [step, order, checkStatus]);

  const createOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError("Nama dan email wajib diisi buat nerbitin QRIS.");
      return;
    }
    setStep("creating");
    try {
      const response = await fetch("/api/sumopod/create-qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          planName: plan.name,
          amount: plan.price,
          customerName: name.trim(),
          customerEmail: email.trim(),
        }),
      });
      const data = (await response.json()) as QrisResponse;
      if (!data.ok) {
        setError(data.error || "Gagal bikin QRIS. Coba lagi ya.");
        setStep("form");
        return;
      }
      setOrder(data);
      setStep("qr");
    } catch {
      setError("Nggak bisa nyambung ke server. Cek koneksi lalu coba lagi.");
      setStep("form");
    }
  };

  const copyOrderId = async () => {
    if (!order?.orderId) return;
    try {
      await navigator.clipboard.writeText(order.orderId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <motion.button
        type="button"
        aria-label="Tutup checkout"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 14 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="relative z-10 my-6 w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-line px-5 py-4">
          <div>
            <p className="font-metric text-[10px] font-bold uppercase tracking-widest text-sky-dark">Checkout QRIS</p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-ink">{plan.name}</h2>
            <p className="font-metric text-sm font-semibold text-sky-dark">
              {rupiah.format(plan.price)} <span className="text-xs font-normal text-slate">/bulan</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate transition hover:bg-canvas hover:text-ink"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[76vh] overflow-y-auto px-5 py-5">
          <AnimatePresence mode="wait">
            {step === "form" ? (
              <motion.form
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={createOrder}
                className="space-y-3.5"
              >
                <p className="text-sm leading-relaxed text-slate">
                  QRIS dinamis bakal dibuat sesuai nominal. Bayar pakai e-wallet atau m-banking
                  apa aja yang support QRIS.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate">
                    Nama
                  </label>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-sky-dark focus:bg-surface"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-sky-dark focus:bg-surface"
                  />
                </div>

                {error ? (
                  <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">{error}</p>
                ) : null}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-bold text-white transition hover:bg-ink-hover active:scale-95"
                >
                  Buat QRIS {rupiah.format(plan.price)}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-dark" /> Diproses lewat Sumopod ·
                  pembayaran diverifikasi otomatis
                </p>
              </motion.form>
            ) : null}

            {step === "creating" ? (
              <motion.div
                key="creating"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-10 text-center"
              >
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-sky-dark" />
                <p className="mt-3 text-sm font-medium text-ink">Menerbitkan QRIS...</p>
                <p className="mt-1 text-xs text-slate">Bentar, jangan tutup halaman ini.</p>
              </motion.div>
            ) : null}

            {step === "qr" && order ? (
              <motion.div
                key="qr"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                {order.sandboxMode ? (
                  <div className="rounded-xl border border-sky-dark/25 bg-sky-soft/70 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-dark">
                      <Info className="h-4 w-4" /> Mode Sandbox Aktif (Menunggu Approval Sumopod)
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink/80">
                      {order.message}
                    </p>
                  </div>
                ) : null}

                <div className="rounded-2xl border border-line bg-canvas p-4 text-center">
                  {order.qrImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={order.qrImageUrl}
                      alt="QRIS pembayaran"
                      className="mx-auto h-52 w-52 rounded-xl bg-white object-contain p-2"
                    />
                  ) : order.qrString ? (
                    <div className="mx-auto w-fit rounded-xl bg-white p-3 shadow-sm">
                      <QRCodeSVG value={order.qrString} size={196} level="M" bgColor="#FFFFFF" fgColor="#0F172A" />
                    </div>
                  ) : null}

                  <p className="mt-3 font-metric text-2xl font-extrabold text-ink">
                    {rupiah.format(order.amount ?? plan.price)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate">
                    Scan pakai GoPay, OVO, DANA, ShopeePay, atau m-banking.
                  </p>

                  {order.sandboxMode ? (
                    <button
                      type="button"
                      onClick={markPaid}
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-lime-main px-5 py-2.5 text-xs font-bold text-ink shadow-sm transition hover:brightness-95 active:scale-95"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Simulasi Pembayaran Berhasil (Demo)
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wide text-slate">Order ID</p>
                    <p className="truncate font-mono text-xs text-ink">{order.orderId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={copyOrderId}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-slate transition hover:text-ink"
                  >
                    <Copy className="h-3 w-3" /> {copied ? "Copied" : "Copy"}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs text-slate">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-dark opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-dark" />
                    </span>
                    Nunggu pembayaran · {Math.floor(secondsLeft / 60)}:
                    {String(secondsLeft % 60).padStart(2, "0")}
                  </p>
                  <button
                    type="button"
                    onClick={() => order.orderId && checkStatus(order.orderId)}
                    disabled={checking || order.sandboxMode}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-slate transition hover:text-sky-dark disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} /> Cek status
                  </button>
                </div>

                {status !== "PENDING" ? (
                  <p className="rounded-lg bg-canvas px-3 py-2 text-center font-mono text-[11px] text-slate">
                    Status: {status}
                  </p>
                ) : null}
              </motion.div>
            ) : null}

            {step === "paid" ? (
              <motion.div
                key="paid"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-8 text-center"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint-soft text-mint">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-ink">Pembayaran berhasil!</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate">
                  Akun kamu sekarang aktif di <span className="font-semibold text-sky-dark">{plan.name}</span>.
                  Sesi unlimited sampai 15 menit udah kebuka.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-white transition hover:bg-ink-hover"
                >
                  Gas latihan sekarang
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
