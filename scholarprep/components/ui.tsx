"use client";

import { useId, useState, type ReactNode } from "react";
import { IconCheck, IconCopy } from "./icons";

export function ScoreRing({
  score,
  size = 136,
  caption = "dari 100",
}: {
  score: number;
  size?: number;
  caption?: string;
}) {
  const gradientId = useId().replace(/:/g, "");
  const glowId = useId().replace(/:/g, "");
  const stroke = Math.max(9, Math.round(size * 0.08));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const value = Math.max(0, Math.min(100, score));
  const dash = (value / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        aria-hidden
        className="absolute inset-2 rounded-full bg-gradient-to-br from-navy/[0.07] to-emerald/[0.07] blur-md"
      />
      <svg width={size} height={size} className="relative -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EDF1F7"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
          style={{ filter: `drop-shadow(0 2px 6px rgba(30,58,138,0.25))` }}
        />
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="55%" stopColor="#2563A8" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id={glowId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.25" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="tnum font-serif font-semibold leading-none tracking-tight text-ink"
          style={{ fontSize: Math.round(size * 0.29) }}
        >
          {score}
        </span>
        <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
          {caption}
        </span>
      </div>
    </div>
  );
}

export function Meter({
  value,
  tone = "navy",
}: {
  value: number;
  tone?: "navy" | "emerald" | "amber";
}) {
  const fill =
    tone === "emerald"
      ? "from-emerald to-[#34B98A]"
      : tone === "amber"
        ? "from-amber-500 to-amber-400"
        : "from-navy to-[#3F6BC0]";

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/60">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${fill} transition-[width] duration-700 ease-out`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function EngineBadge({
  engine,
  model,
}: {
  engine: "router" | "fallback";
  model?: string;
}) {
  if (engine === "router") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/[0.07] px-2.5 py-1 text-[11px] font-semibold text-navy ring-1 ring-inset ring-navy/10">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
        Dinilai AI
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
      Penilaian standar
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "PAID"
      ? "bg-emerald/10 text-emerald ring-emerald/20"
      : status === "PENDING"
        ? "bg-amber-50 text-amber-700 ring-amber-200"
        : "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset ${tone}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${status === "PAID" ? "bg-emerald" : status === "PENDING" ? "bg-amber-500" : "bg-slate-400"}`}
      />
      {status}
    </span>
  );
}

export function CopyButton({
  value,
  label = "Salin",
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:bg-slate-50 ${className}`}
    >
      {copied ? <IconCheck className="h-3.5 w-3.5 text-emerald" /> : <IconCopy className="h-3.5 w-3.5" />}
      {copied ? "Tersalin" : label}
    </button>
  );
}

export function EmptyHint({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex h-full min-h-[420px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 grid-paper opacity-40 [mask-image:radial-gradient(60%_50%_at_50%_45%,#000,transparent)]"
      />
      <div className="relative mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-navy/10 bg-white text-navy shadow-card">
        {icon}
      </div>
      <h3 className="relative font-serif text-lg font-semibold text-ink">{title}</h3>
      <div className="relative mt-2 max-w-sm text-sm leading-relaxed text-slate-500">{children}</div>
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`animate-spin ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">
      <span className="h-px w-4 bg-slate-300" />
      {children}
    </p>
  );
}
