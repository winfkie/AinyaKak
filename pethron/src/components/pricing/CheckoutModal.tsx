"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { getSupabaseClient } from "@/lib/supabase";
import { setPlan } from "@/lib/store";
import type { Plan } from "@/lib/plans";

interface CheckoutModalProps {
  plan: Plan;
  onClose: () => void;
}

type Step = "form" | "creating" | "qr" | "pending_review" | "paid";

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

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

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

  useEffect(() => {
    return () => {
      if (proofPreview) URL.revokeObjectURL(proofPreview);
    };
  }, [proofPreview]);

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
        const response = await fetch(
          `/api/sumopod/check-status?orderId=${encodeURIComponent(orderId)}`,
          { cache: "no-store" },
        );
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
      setError("Nama dan email wajib diisi buat nerbitin pembayaran.");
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
        setError(data.error || "Gagal memproses order. Coba lagi ya.");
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

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setProofError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setProofFile(null);
      setProofPreview(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setProofError("Harap unggah file gambar (JPG, PNG, atau WEBP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProofError("Ukuran gambar maksimal 5 MB.");
      return;
    }
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
  };

  const handleSubmitProof = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!order) return;
    if (!proofFile) {
      setProofError("Pilih dulu screenshot atau foto bukti pembayaran kamu.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setProofError("Koneksi Supabase belum aktif.");
      return;
    }

    setUploadingProof(true);
    setProofError(null);

    try {
      const ext = proofFile.name.split(".").pop()?.toLowerCase() || "png";
      const safeOrderId = (order.orderId || `order-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "");
      const filePath = `${safeOrderId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(filePath, proofFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        setProofError(`Gagal mengunggah bukti: ${uploadError.message}`);
        setUploadingProof(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("payment-proofs")
        .getPublicUrl(filePath);

      const finalAmount = order.amount ?? plan.price;
      const finalOrderId = order.orderId || safeOrderId;

      const { error: insertError } = await supabase
        .from("payment_confirmations")
        .insert({
          order_id: finalOrderId,
          plan_id: plan.id,
          plan_name: plan.name,
          amount: finalAmount,
          customer_name: name.trim(),
          customer_email: email.trim(),
          proof_path: filePath,
          proof_url: publicUrlData.publicUrl,
          status: "pending",
        });

      if (insertError) {
        setProofError(`Bukti terunggah, tapi gagal menyimpan catatan: ${insertError.message}`);
        setUploadingProof(false);
        return;
      }

      setStatus("PENDING_VERIFICATION");
      setStep("pending_review");
    } catch {
      setProofError("Terjadi kesalahan saat mengirim bukti pembayaran.");
    } finally {
      setUploadingProof(false);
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

  const displayAmount = order?.amount ?? plan.price;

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
            <p className="font-metric text-[10px] font-bold uppercase tracking-widest text-sky-dark">
              Checkout Pembayaran
            </p>
            <h2 className="mt-0.5 font-display text-xl font-bold text-ink">{plan.name}</h2>
            <p className="font-metric text-sm font-semibold text-sky-dark">
              {rupiah.format(plan.price)}{" "}
              <span className="text-xs font-normal text-slate">/bulan</span>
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
                  Lanjutkan untuk memproses order. Jika QR dinamis belum tersedia, kamu akan
                  diarahkan otomatis ke QRIS statis sesuai nominal paket.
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
                  <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-bold text-white transition hover:bg-ink-hover active:scale-95"
                >
                  Lanjut Pembayaran {rupiah.format(plan.price)}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-dark" /> Jalur Sumopod + fallback QRIS
                  statis &amp; konfirmasi bukti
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
                <p className="mt-3 text-sm font-medium text-ink">Menyiapkan pembayaran...</p>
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
                <div className="rounded-xl border border-sky-dark/30 bg-sky-soft/75 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-dark">
                    <Info className="h-4 w-4 shrink-0" /> QR Dinamis Belum Tersedia — Dialihkan ke QRIS Statis
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink/85">
                    Silakan scan QRIS statis di bawah ini lalu ketik nominal{" "}
                    <span className="font-bold text-ink">{rupiah.format(displayAmount)}</span>{" "}
                    sesuai yang tertera di layar. Setelah bayar, unggah bukti pembayarannya di bawah.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-canvas p-4 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/qris-pethron.png"
                    alt="QRIS Statis Pembayaran Pethron"
                    className="mx-auto h-56 w-56 rounded-xl border border-line bg-white object-contain p-2 shadow-sm"
                  />

                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate">
                    Nominal Pembayaran
                  </p>
                  <p className="mt-0.5 font-metric text-2xl font-extrabold text-ink">
                    {rupiah.format(displayAmount)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate">
                    Scan pakai GoPay, OVO, DANA, ShopeePay, atau m-banking. Pastikan nominal sesuai.
                  </p>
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

                <form
                  onSubmit={handleSubmitProof}
                  className="space-y-3 rounded-2xl border border-line bg-surface p-3.5"
                >
                  <div>
                    <label
                      htmlFor="proof-upload"
                      className="block text-xs font-bold uppercase tracking-wide text-ink"
                    >
                      Upload Bukti Pembayaran
                    </label>
                    <p className="mt-0.5 text-[11px] text-slate">
                      Lampirkan screenshot transaksi yang menunjukkan nominal{" "}
                      <span className="font-semibold text-ink">{rupiah.format(displayAmount)}</span>.
                    </p>
                  </div>

                  <input
                    id="proof-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-ink-hover"
                  />

                  {proofPreview ? (
                    <div className="overflow-hidden rounded-xl border border-line bg-canvas p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={proofPreview}
                        alt="Preview bukti pembayaran"
                        className="mx-auto max-h-40 rounded-lg object-contain"
                      />
                    </div>
                  ) : null}

                  {proofError ? (
                    <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
                      {proofError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={uploadingProof || !proofFile}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-bold text-white transition hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {uploadingProof ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Mengirim Bukti...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" /> Kirim Bukti Pembayaran
                      </>
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs text-slate">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-dark opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-dark" />
                    </span>
                    Sesi pembayaran · {Math.floor(secondsLeft / 60)}:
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

            {step === "pending_review" ? (
              <motion.div
                key="pending_review"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-7 text-center"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-soft text-sky-dark">
                  <Clock className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-ink">
                  Bukti pembayaran terkirim!
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate">
                  Konfirmasi untuk paket <span className="font-semibold text-ink">{plan.name}</span>{" "}
                  ({rupiah.format(displayAmount)}) sedang{" "}
                  <span className="font-semibold text-sky-dark">menunggu verifikasi</span>. Setelah
                  disetujui, status paket akun kamu akan diperbarui.
                </p>
                {order?.orderId ? (
                  <p className="mt-3 inline-block rounded-lg border border-line bg-canvas px-3 py-1 font-mono text-xs text-slate">
                    Order ID: {order.orderId}
                  </p>
                ) : null}
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-white transition hover:bg-ink-hover"
                  >
                    Selesai
                  </button>
                </div>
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
                <h3 className="mt-4 font-display text-2xl font-bold text-ink">
                  Pembayaran berhasil!
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate">
                  Akun kamu sekarang aktif di{" "}
                  <span className="font-semibold text-sky-dark">{plan.name}</span>. Sesi unlimited
                  sampai 15 menit udah kebuka.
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