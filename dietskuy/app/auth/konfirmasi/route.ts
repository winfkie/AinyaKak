import { NextResponse, type NextRequest } from "next/server";

import { buatKlienServer } from "@/lib/supabase/server";

/**
 * Tujuan tautan konfirmasi email Supabase (PKCE code).
 * Menukar code jadi sesi, lalu mendaratkan pengguna di beranda.
 */
export async function GET(permintaan: NextRequest) {
  const kode = permintaan.nextUrl.searchParams.get("code");

  if (!kode) {
    return NextResponse.redirect(new URL("/masuk", permintaan.url));
  }

  try {
    const supabase = await buatKlienServer();
    const { error } = await supabase.auth.exchangeCodeForSession(kode);
    if (error) {
      return NextResponse.redirect(new URL("/masuk?galat=konfirmasi", permintaan.url));
    }
  } catch {
    return NextResponse.redirect(new URL("/masuk?galat=konfirmasi", permintaan.url));
  }

  return NextResponse.redirect(new URL("/", permintaan.url));
}
