import { NextResponse, type NextRequest } from "next/server";
import { claimGuestEssays, claimGuestSessions, getQuota } from "@/lib/store";
import { supabaseServer } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/site-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeNext(value: string | null): string {
  if (!value) return "/esai";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/esai";
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  // Origin aktif (bukan hardcode) agar sesi tidak putus antara localhost dan IP lokal.
  const origin = requestOrigin(request);

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", origin));
  }

  const supabase = await supabaseServer();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login?error=not_configured", origin));
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=exchange_failed", origin));
  }

  // Login pertama: pastikan baris kuota awal sudah ada sebelum halaman dibuka.
  const user = data.user ?? data.session?.user;
  if (user?.id) {
    try {
      await getQuota(user.id, user.email ?? "");
    } catch {
      // penyimpanan belum siap — halaman akun akan membuat barisnya saat dibuka
    }

    // Riwayat tamu (esai + wawancara) pindah ke akun tepat setelah login.
    const guestId = request.cookies.get("sp_gid")?.value;
    if (guestId) {
      try {
        await claimGuestEssays(user.id, user.email ?? "", guestId);
        await claimGuestSessions(user.id, user.email ?? "", guestId);
      } catch {
        // klaim diulang oleh /api/essay/claim saat halaman dibuka
      }
    }
  }

  return NextResponse.redirect(new URL(next, origin));
}
