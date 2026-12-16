"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CreditCard,
  HelpCircle,
  Lock,
  Users,
  Zap,
} from "lucide-react";
import CheckoutModal from "./CheckoutModal";
import { useAuth } from "@/components/AuthProvider";
import { PLANS, type Plan } from "@/lib/plans";

const FAQ = [
  {
    q: "Guest mode itu apa?",
    a: "Kamu bisa langsung latihan tanpa daftar. Semua sesi kesimpan di browser kamu. Pas mau simpan permanen atau upgrade, baru diminta bikin akun — dan semua sesi guest otomatis ikut pindah.",
  },
  {
    q: "Pembayarannya gimana?",
    a: "Setelah klik paket, sistem memproses order lalu mengarahkan ke QRIS statis sesuai nominal paket bila QR dinamis belum tersedia. Setelah bayar, unggah bukti pembayaran dan paket akan aktif setelah diverifikasi.",
  },
  {
    q: "Bisa berhenti kapan aja?",
    a: "Bisa. Ini langganan bulanan, nggak ada kontrak. Kalau nggak diperpanjang, akun balik ke Free dan riwayat latihan tetap aman.",
  },
  {
    q: "Beda Pro Solo sama Team Pack?",
    a: "Pro Solo buat kamu sendiri: unlimited sesi sampai 15 menit plus semua persona juri. Team Pack nambah kapasitas 1 tim sampai 5 orang, shared history, dan Golden Answer library bareng.",
  },
];

export default function PricingClient() {
  const { account, isLoggedIn, openAuth } = useAuth();
  const [checkout, setCheckout] = useState<Plan | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("pro");
  const currentPlan = account?.plan ?? "free";

  const handleUpgrade = (plan: Plan) => {
    setSelectedPlanId(plan.id);
    if (!isLoggedIn) {
      openAuth("register", () => setCheckout(plan));
      return;
    }
    setCheckout(plan);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1 text-xs font-semibold text-sky-dark">
          <CreditCard className="h-3.5 w-3.5 text-sky-dark" /> Bayar pakai QRIS &amp; konfirmasi bukti
        </span>
        <h1 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
          Investasi kecil buat momen{" "}
          <span className="font-editorial font-normal text-sky-dark">presentasi terbaikmu.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate sm:text-base">
          Mulai gratis dulu. Klik kartu paket untuk memilih, upgrade buat sesi lebih panjang,
          semua persona juri, dan Golden Answer tiap jawaban.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan, index) => {
          const isCurrent = currentPlan === plan.id;
          const isSelected = selectedPlanId === plan.id;
          const isFeatured = Boolean(plan.highlight);

          return (
            <motion.div
              key={plan.id}
              onClick={() => setSelectedPlanId(plan.id)}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 24, delay: index * 0.07 }}
              className={`relative flex cursor-pointer flex-col rounded-3xl p-6 tactile-card ${
                isSelected ? "active" : ""
              } ${
                isFeatured
                  ? "bg-ink text-white"
                  : "bg-surface text-ink"
              }`}
            >
              {isFeatured ? (
                <span className="absolute -top-3.5 left-6 inline-flex items-center gap-1 rounded-full bg-lime-main px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-ink shadow-sm">
                  Paling sering dipilih
                </span>
              ) : null}

              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className={`font-display text-xl font-bold ${isFeatured ? "text-white" : "text-ink"}`}>
                    {plan.name}
                  </h2>
                  <p className={`mt-1 text-xs leading-relaxed ${isFeatured ? "text-white/75" : "text-slate"}`}>
                    {plan.tagline}
                  </p>
                </div>
                {isCurrent ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      isFeatured ? "bg-white/15 text-white" : "bg-sky-soft text-sky-dark"
                    }`}
                  >
                    <BadgeCheck className="h-3 w-3" /> Aktif
                  </span>
                ) : isSelected ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      isFeatured ? "bg-lime-main text-ink" : "bg-sky-dark text-white"
                    }`}
                  >
                    Dipilih
                  </span>
                ) : null}
              </div>

              <div className="mt-5 flex items-end gap-1">
                <span className={`font-metric text-3xl font-extrabold ${isFeatured ? "text-white" : "text-ink"}`}>
                  {plan.priceLabel}
                </span>
                <span className={`pb-1 text-xs ${isFeatured ? "text-white/65" : "text-slate"}`}>{plan.period}</span>
              </div>

              <ul className="mt-5 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-xs leading-relaxed">
                    <Check
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${isFeatured ? "text-lime-main" : "text-sky-dark"}`}
                    />
                    <span className={isFeatured ? "text-white/85" : "text-slate"}>{feature}</span>
                  </li>
                ))}
              </ul>

              {plan.id === "free" ? (
                <Link
                  href="/studio"
                  onClick={(e) => e.stopPropagation()}
                  className="mt-6 flex items-center justify-center gap-1.5 rounded-full border border-line bg-canvas px-4 py-3 text-sm font-semibold text-ink transition hover:border-sky-dark hover:text-sky-dark active:scale-95"
                >
                  {plan.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleUpgrade(plan);
                  }}
                  className={`mt-6 flex items-center justify-center gap-1.5 rounded-full px-4 py-3 text-sm font-bold transition active:scale-95 ${
                    isFeatured
                      ? "bg-lime-main text-ink hover:brightness-95"
                      : "bg-ink text-white hover:bg-ink-hover"
                  }`}
                >
                  {isCurrent ? "Perpanjang paket" : plan.cta} <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {!isLoggedIn ? (
        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-sky-dark/20 bg-sky-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-ink">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-dark" />
            Belum punya akun? Nggak masalah — klik upgrade, bikin akun sebentar, sesi guest kamu
            otomatis kebawa ke akun baru.
          </p>
          <button
            type="button"
            onClick={() => openAuth("register")}
            className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:bg-ink-hover"
          >
            Bikin akun dulu
          </button>
        </div>
      ) : null}

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Zap, title: "Verifikasi jelas", body: "Unggah bukti bayar lalu paket aktif setelah dicek dan disetujui." },
          { icon: Users, title: "Ramah tim", body: "Team Pack muat sampai 5 orang buat latihan bareng." },
          { icon: BadgeCheck, title: "Tanpa kontrak", body: "Langganan bulanan, berhenti kapan aja tanpa drama." },
        ].map((item) => (
          <div key={item.title} className="flex items-start gap-3 rounded-2xl tactile-card p-4">
            <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-sky-dark" />
            <div>
              <p className="text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate">{item.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-ink">
          <HelpCircle className="h-5 w-5 text-sky-dark" /> Masih mikir? Ini jawabannya.
        </h2>
        <div className="mt-4 space-y-2">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-line bg-surface px-4 py-3 transition hover:border-sky-dark/30"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink">
                {item.q}
                <span className="font-metric text-slate transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-slate">{item.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="mt-10 flex flex-col items-center gap-2 rounded-3xl border border-line bg-white px-5 py-6 text-center">
        <p className="text-sm font-semibold text-ink">Belum yakin? Pakai Free plan dulu.</p>
        <p className="max-w-md text-xs leading-relaxed text-slate">
          2 sesi gratis tiap bulan, tanpa kartu kredit, tanpa daftar. Kalau cocok, baru upgrade.
        </p>
        <Link
          href="/studio"
          className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink-hover"
        >
          Coba gratis sekarang <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <AnimatePresence>
        {checkout ? <CheckoutModal plan={checkout} onClose={() => setCheckout(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}