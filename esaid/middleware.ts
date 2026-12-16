import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";
import { isSessionDeletion } from "@/lib/supabase/cookie-guard";

/**
 * Menyegarkan cookie sesi Supabase pada setiap request agar Server Component
 * selalu melihat user terbaru. Dilewati total bila Supabase belum dikonfigurasi.
 */
export async function middleware(request: NextRequest) {
  if (!supabaseConfigured()) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Jangan pernah menghapus cookie sesi dari middleware: kegagalan penyegaran
        // token (rotasi paralel) bukan berarti user benar-benar keluar.
        cookiesToSet = cookiesToSet.filter(({ value, options }) => !isSessionDeletion(value, options));
        if (cookiesToSet.length === 0) return;
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch {
    /* jaringan bermasalah: biarkan request lewat tanpa sesi */
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico)$).*)"],
};
