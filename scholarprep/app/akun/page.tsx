import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { IconArrowRight, IconCheck, IconFileText, IconLock, IconMessages } from "@/components/icons";
import { EngineBadge } from "@/components/ui";
import { getAuthUser } from "@/lib/supabase/server";
import { getQuota, listEssaysForUser, listOrdersForUser, listSessionsForUser, quotaActive } from "@/lib/store";
import { rupiah, shortDate } from "@/lib/account";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Akun & Riwayat — esaid",
};

export default async function AkunPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login?redirect=/akun");

  const quota = await getQuota(user.id, user.email);
  const essays = await listEssaysForUser(user.id);
  const sessions = await listSessionsForUser(user.id);
  const orders = listOrdersForUser(user.id);
  const active = quotaActive(quota);
  const planLabel = active ? "Paket Sprint 1 Bulan" : "Gratis";

  const statusLabel: Record<string, string> = {
    PAID: "Lunas",
    PENDING: "Menunggu",
    EXPIRED: "Kedaluwarsa",
    FAILED: "Gagal",
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Akun</p>
            <h1 className="mt-1.5 font-serif text-[27px] leading-tight tracking-tight text-carbon">
              {user.name || user.email.split("@")[0]}
            </h1>
            <p className="mt-1 text-[12.5px] text-muted">{user.email}</p>
          </div>
          <Link href="/esai?upgrade=sprint" className="btn-primary">
            + Isi kuota / upgrade <IconArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <p className="eyebrow">Paket aktif</p>
            <p className="mt-2 font-serif text-[20px] font-semibold text-carbon">{planLabel}</p>
            <p className="mt-1 text-[11.5px] text-muted">
              {active && quota.expiresAt
                ? `Berlaku sampai ${shortDate(quota.expiresAt)}`
                : "Belum ada paket berjalan"}
            </p>
            {active ? (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald">
                <IconCheck className="h-3.5 w-3.5" /> Semua jenis beasiswa
              </p>
            ) : (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] text-zinc-400">
                <IconLock className="h-3.5 w-3.5" /> Akses detail per sesi
              </p>
            )}
          </div>

          <div className="card p-5">
            <p className="eyebrow">Kuota esai</p>
            <p className="mt-2 font-serif text-[30px] font-semibold leading-none text-carbon">
              {quota.essayCredits}
              <span className="ml-1 text-[13px] font-normal text-zinc-400">
                {quota.plan === "sprint" ? "/ 10" : "kredit"}
              </span>
            </p>
            <p className="mt-1.5 text-[11.5px] text-muted">
              {quota.plan === "sprint"
                ? "Kredit evaluasi lengkap, termasuk analisis per paragraf"
                : quota.freeEssayUsed
                  ? "Skor ringkas gratis sudah dipakai"
                  : "1 skor ringkas gratis tersedia"}
            </p>
            <Link href="/esai" className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-cobalt">
              Nilai esai <IconArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="card p-5">
            <p className="eyebrow">Kuota wawancara</p>
            <p className="mt-2 font-serif text-[30px] font-semibold leading-none text-carbon">
              {quota.interviewCredits}
              <span className="ml-1 text-[13px] font-normal text-zinc-400">
                {quota.plan === "sprint" ? "/ 6" : "kredit"}
              </span>
            </p>
            <p className="mt-1.5 text-[11.5px] text-muted">Sesi penuh termasuk laporan penilaian</p>
            <Link
              href="/wawancara"
              className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-cobalt"
            >
              Mulai sesi <IconArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>

        <section className="mt-7 grid gap-4 lg:grid-cols-2">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <p className="text-[13.5px] font-semibold text-carbon">Riwayat evaluasi esai</p>
                <p className="text-[11px] text-zinc-400">{essays.length} evaluasi</p>
              </div>
              <IconFileText className="h-4 w-4 text-zinc-300" />
            </div>
            {essays.length === 0 ? (
              <p className="px-5 py-8 text-center text-[12.5px] text-zinc-400">
                Belum ada esai yang dinilai. Mulai dari halaman Cek Esai.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {essays.map((essay) => (
                  <li key={essay.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-carbon">
                        {essay.essayType} · {essay.scholarship}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {essay.wordCount} kata · {shortDate(essay.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tnum font-serif text-[17px] font-semibold text-carbon">{essay.analysis.score}</span>
                      {essay.unlocked ? (
                        <span className="rounded-full bg-emerald/10 px-2 py-0.5 text-[10px] font-semibold text-emerald">
                          Lengkap
                        </span>
                      ) : (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500">
                          Ringkas
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line px-5 py-3">
              <Link href="/esai" className="text-[12px] font-semibold text-cobalt">
                Buka riwayat di halaman esai →
              </Link>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <p className="text-[13.5px] font-semibold text-carbon">Riwayat simulasi wawancara</p>
                <p className="text-[11px] text-zinc-400">{sessions.length} sesi</p>
              </div>
              <IconMessages className="h-4 w-4 text-zinc-300" />
            </div>
            {sessions.length === 0 ? (
              <p className="px-5 py-8 text-center text-[12.5px] text-zinc-400">
                Belum ada sesi wawancara. Mulai dari halaman Wawancara.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {sessions.map((session) => (
                  <li key={session.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-carbon">
                        {session.major} · {session.scholarship}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {session.questionsAsked} pertanyaan · {shortDate(session.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tnum font-serif text-[17px] font-semibold text-carbon">
                        {session.report?.overallScore ?? "—"}
                      </span>
                      {session.unlocked ? (
                        <span className="rounded-full bg-emerald/10 px-2 py-0.5 text-[10px] font-semibold text-emerald">
                          Penuh
                        </span>
                      ) : (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500">
                          Terkunci
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line px-5 py-3">
              <Link href="/wawancara" className="text-[12px] font-semibold text-cobalt">
                Buka riwayat di halaman wawancara →
              </Link>
            </div>
          </div>
        </section>

        <section className="card mt-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="text-[13.5px] font-semibold text-carbon">Transaksi</p>
              <p className="text-[11px] text-zinc-400">{orders.length} pembayaran</p>
            </div>
          </div>
          {orders.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-zinc-400">Belum ada transaksi.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead className="bg-canvas text-[10.5px] uppercase tracking-wide text-zinc-400">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Order</th>
                    <th className="px-3 py-2.5 font-semibold">Paket</th>
                    <th className="px-3 py-2.5 font-semibold">Nominal</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-5 py-2.5 font-semibold">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-5 py-2.5 font-mono text-[10.5px] text-zinc-500">{order.id}</td>
                      <td className="px-3 py-2.5 text-zinc-700">
                        {order.product === "sprint"
                          ? "Sprint 1 Bulan"
                          : order.kind === "essay"
                            ? "Unlock Sesi Esai"
                            : "Unlock Sesi Wawancara"}
                      </td>
                      <td className="tnum px-3 py-2.5 font-semibold text-carbon">{rupiah(order.amount)}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            order.status === "PAID"
                              ? "bg-emerald/10 text-emerald"
                              : order.status === "PENDING"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-zinc-100 text-zinc-500"
                          }`}
                        >
                          {statusLabel[order.status] ?? order.status}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-zinc-500">{shortDate(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="mt-5 text-[11px] text-zinc-400">
          Hasil sesi yang sudah dibuka tersimpan permanen dan bisa dibaca ulang kapan saja.
        </p>
      </main>
    </div>
  );
}
