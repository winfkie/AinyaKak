import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";
import { getAuthUser } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";
import { listOrdersForUser } from "@/lib/store";
import { PRICE_IDR } from "@/lib/types";

export const dynamic = "force-dynamic";

const PRODUCT_LABEL: Record<string, string> = {
  essay: "Analisis lengkap esai",
  interview: "Sesi wawancara penuh",
};

const STATUS_STYLE: Record<string, string> = {
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-200",
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default async function AccountPage() {
  if (!supabaseConfigured()) {
    return (
      <main className="mx-auto max-w-xl px-5 py-20">
        <h1 className="font-serif text-[28px] text-ink">Akun belum aktif</h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-slate-600">
          Login belum dikonfigurasi. Tambahkan <span className="font-mono text-[12px]">NEXT_PUBLIC_SUPABASE_URL</span> dan{" "}
          <span className="font-mono text-[12px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> di{" "}
          <span className="font-mono text-[12px]">.env.local</span>, lalu restart server.
        </p>
        <Link href="/" className="btn-ghost mt-6 inline-flex">
          Kembali ke latihan
        </Link>
      </main>
    );
  }

  const user = await getAuthUser();
  if (!user) redirect("/login?redirect=/akun");

  const orders = listOrdersForUser(user.id);
  const paid = orders.filter((order) => order.status === "PAID");

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link href="/" className="font-serif text-[17px] font-semibold tracking-tight text-ink">
            ScholarPrep
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-[12.5px] font-medium text-slate-500 transition hover:text-navy">
              Latihan
            </Link>
            <LogoutButton className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:py-12">
        <p className="eyebrow">Akun saya</p>
        <h1 className="mt-2 font-serif text-[30px] leading-tight tracking-tight text-ink">{user.name}</h1>
        <p className="mt-1 text-[13px] text-slate-500">{user.email}</p>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            ["Akses premium", String(paid.length), "transaksi lunas"],
            ["Total transaksi", String(orders.length), "semua status"],
            ["Harga per akses", `Rp${PRICE_IDR.toLocaleString("id-ID")}`, "sekali bayar"],
          ].map(([label, value, note]) => (
            <div key={label} className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
              <p className="mt-1.5 font-serif text-[26px] leading-none text-ink">{value}</p>
              <p className="mt-1 text-[11.5px] text-slate-500">{note}</p>
            </div>
          ))}
        </div>

        <section className="mt-8">
          <h2 className="font-serif text-[20px] text-ink">Riwayat transaksi</h2>
          {orders.length === 0 ? (
            <div className="card mt-3 p-6">
              <p className="text-[13px] leading-relaxed text-slate-600">
                Belum ada transaksi. Akses premium dibuka dari tombol hijau di tab esai atau wawancara, dan otomatis
                tersimpan di akun ini setelah pembayaran lunas.
              </p>
              <Link href="/#workspace" className="btn-primary mt-4 inline-flex">
                Mulai latihan
              </Link>
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {orders.map((order) => (
                <li key={order.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      {PRODUCT_LABEL[order.product] ?? order.product}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{order.id}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[12.5px] font-medium text-ink">
                      Rp{order.amount.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[11.5px] text-slate-500">{formatDate(order.createdAt)}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide ring-1 ring-inset ${
                        STATUS_STYLE[order.status] ?? STATUS_STYLE.PENDING
                      }`}
                    >
                      {order.status === "PAID" ? "Lunas" : order.status === "PENDING" ? "Menunggu" : order.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
