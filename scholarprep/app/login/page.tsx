import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { IconSparkles } from "@/components/icons";
import { getAuthUser } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

function safeNext(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return "/";
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(params.redirect);

  const user = await getAuthUser();
  if (user) redirect(next);

  const oauthError = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2">
            <IconSparkles className="h-[18px] w-[18px] text-cobalt" />
            <span className="font-serif text-[18px] font-semibold tracking-tight text-carbon">ScholarPrep</span>
          </Link>
          <Link href="/" className="text-[12.5px] font-medium text-muted transition hover:text-carbon">
            Kembali
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:py-14 md:grid-cols-[1fr_400px] md:items-start">
        <section className="max-w-md">
          <p className="eyebrow">Akun</p>
          <h1 className="mt-3 font-serif text-[30px] leading-tight tracking-tight text-ink sm:text-[36px]">
            Simpan hasil latihanmu, bukan cuma lihat sekali.
          </h1>
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
            Kedua fitur bisa dicoba langsung dari halaman utama. Akun dipakai saat kamu ingin menyimpan riwayat,
            membuka analisis lengkap, atau melanjutkan sesi wawancara yang sudah dibayar.
          </p>
          <ul className="mt-6 space-y-2.5 text-[12.5px] text-muted">
            {[
              "Riwayat penilaian esai dan laporan wawancara tersimpan per akun",
              "Status akses premium menempel ke akun, bukan ke satu perangkat",
              "Draf esai dan sesi wawancara tetap utuh setelah login",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          {oauthError ? (
            <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[12px] text-rose-700">
              Login Google gagal. Coba lagi atau gunakan email dan kata sandi.
            </p>
          ) : null}
          <LoginForm next={next} configured={supabaseConfigured()} />
        </section>
      </main>
    </div>
  );
}
