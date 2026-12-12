import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Menyegarkan token sesi Supabase di setiap request supaya cookie tetap hidup.
 * Tidak melakukan pengecekan hak akses — itu tetap di halaman/route masing-masing.
 */
export default async function proxy(permintaan: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const kunci = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  let respons = NextResponse.next({ request: permintaan });
  if (!url || !kunci) return respons;

  const supabase = createServerClient(url, kunci, {
    cookies: {
      getAll: () => permintaan.cookies.getAll(),
      setAll: (daftar) => {
        for (const { name, value } of daftar) {
          permintaan.cookies.set(name, value);
        }
        respons = NextResponse.next({ request: permintaan });
        for (const { name, value, options } of daftar) {
          respons.cookies.set(name, value, options);
        }
      },
    },
  });

  await supabase.auth.getUser();

  return respons;
}

export const config = {
  // /api/webhooks dikecualikan: webhook pembayaran harus sampai apa adanya,
  // tanpa refresh sesi, redirect, atau sentuhan cookie.
  matcher: [
    "/((?!_next/static|_next/image|api/webhooks|fonts/|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)",
  ],
};
