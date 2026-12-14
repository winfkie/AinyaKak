import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { claimGuestEssays, claimGuestSessions } from "@/lib/store";
import { getAuthUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Pindahkan evaluasi esai yang dibuat sebagai tamu ke akun yang baru masuk.
 * Dipanggil otomatis oleh /esai setelah login berhasil.
 */
export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, code: "AUTH_REQUIRED", error: "Masuk ke akunmu dulu untuk menyimpan riwayat." },
      { status: 401 },
    );
  }

  const jar = await cookies();
  const guestId = jar.get("sp_gid")?.value;
  if (!guestId) {
    return NextResponse.json({ ok: true, claimed: 0, ids: [] as string[] });
  }

  let ids: string[] = [];
  try {
    const body = (await request.json()) as { essayIds?: unknown };
    if (Array.isArray(body.essayIds)) {
      ids = body.essayIds.filter((value): value is string => typeof value === "string").slice(0, 10);
    }
  } catch {
    // tanpa body: klaim semua esai tamu perangkat ini
  }

  const email = user.email ?? "";
  const claimed = await claimGuestEssays(user.id, email, guestId, ids);
  const sessions = await claimGuestSessions(user.id, email, guestId);

  return NextResponse.json({
    ok: true,
    claimed: claimed.length,
    ids: claimed.map((essay) => essay.id),
    sessions: sessions.length,
  });
}
