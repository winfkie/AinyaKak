import type { NextRequest } from "next/server";

/**
 * Origin yang sedang dipakai pengunjung.
 * Urutan: NEXT_PUBLIC_SITE_URL (bila diisi) -> header proxy -> host request.
 * Dipakai agar redirect OAuth tidak melompat antar host (localhost vs IP lokal)
 * yang membuat cookie sesi tidak terbaca.
 */
export function requestOrigin(request: NextRequest): string {
  const fixed = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (fixed) return fixed;

  const url = new URL(request.url);
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host).split(",")[0].trim();
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
    (host.startsWith("localhost") || host.startsWith("127.") || host.startsWith("[::1]") ? "http" : url.protocol.replace(":", ""));

  return `${proto}://${host}`;
}
