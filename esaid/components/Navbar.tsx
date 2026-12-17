"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ACCOUNT_EVENT, openUpgrade, type AccountResponse, rupiah } from "@/lib/account";
import { IconChevronDown, IconMenu, IconX } from "./icons";
import { Wordmark } from "./Wordmark";
import { LogoutButton } from "./LogoutButton";

const NAV = [
  { href: "/", label: "Beranda" },
  { href: "/esai", label: "Cek Esai" },
  { href: "/wawancara", label: "Wawancara" },
];

/** Navbar global: dipakai di semua rute, termasuk /login. */
export function Navbar({ initialAccount = null }: { initialAccount?: AccountResponse | null }) {
  const pathname = usePathname();
  const [account, setAccount] = useState<AccountResponse | null>(initialAccount);
  const [open, setOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/account", { cache: "no-store" });
      if (!response.ok) return;
      setAccount((await response.json()) as AccountResponse);
    } catch {
      // diamkan; header tetap menampilkan tombol Masuk
    }
  }, []);

  useEffect(() => {
    void refresh();

    // Sengaja tanpa klien Supabase di browser: penyegaran token cukup di middleware.
    // Dua penyegaran paralel (middleware + browser) saling membatalkan rotasi
    // refresh token dan membuat sesi terhapus sendiri.
    const onChange = () => void refresh();
    window.addEventListener(ACCOUNT_EVENT, onChange);
    window.addEventListener("focus", onChange);

    return () => {
      window.removeEventListener(ACCOUNT_EVENT, onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [refresh]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    setOpen(false);
    setNavOpen(false);
  }, [pathname]);

  const signedIn = Boolean(account?.signedIn);
  const name = account?.user?.name || account?.user?.email?.split("@")[0] || "Akun";
  const quota = account?.quota;
  const planLabel = quota?.plan === "sprint" ? "Paket Sprint" : "Gratis";
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const onLoginPage = pathname === "/login";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Wordmark />

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Navigasi utama">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-2 py-2 text-[12.5px] font-medium transition sm:px-3 ${
                isActive(item.href) ? "text-cobalt" : "text-muted hover:text-carbon"
              }`}
            >
              <span className="relative">
                {item.label}
                {isActive(item.href) ? (
                  <span className="absolute -bottom-[9px] left-0 h-[2px] w-full rounded-full bg-cobalt" />
                ) : null}
              </span>
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!signedIn ? (
            onLoginPage ? null : (
              <Link
                href={`/login?redirect=${encodeURIComponent(pathname === "/" ? "/" : pathname)}`}
                className="inline-flex items-center rounded-lg bg-carbon px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-carbon-hover sm:px-3.5 sm:text-[12.5px]"
              >
                Masuk
              </Link>
            )
          ) : (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-2.5 text-[12.5px] font-semibold text-carbon transition hover:border-zinc-300 hover:shadow-card"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-cobalt text-[11px] font-bold text-white">
                  {name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[86px] truncate">{name}</span>
                <IconChevronDown className={`h-3.5 w-3.5 text-zinc-400 transition ${open ? "rotate-180" : ""}`} />
              </button>

              {open ? (
                <div className="absolute right-0 top-[calc(100%+8px)] w-[248px] overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
                  <div className="border-b border-line px-3.5 py-3">
                    <p className="truncate text-[12.5px] font-semibold text-carbon">{account?.user?.email}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{planLabel}</p>
                  </div>
                  <div className="space-y-1 px-3.5 py-3 text-[12px] text-muted">
                    <p className="flex items-center justify-between">
                      <span>Esai</span>
                      <span className="font-semibold text-carbon">{quota?.essayCredits ?? 0}/10</span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Wawancara</span>
                      <span className="font-semibold text-carbon">{quota?.interviewCredits ?? 0}/6</span>
                    </p>
                    {quota?.plan === "sprint" && quota.expiresAt ? (
                      <p className="pt-1 text-[10.5px] text-zinc-400">
                        Aktif s.d. {new Date(quota.expiresAt).toLocaleDateString("id-ID")}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1 border-t border-line px-2 py-2">
                    <Link
                      href="/esai?upgrade=sprint"
                      onClick={() => {
                        openUpgrade("sprint");
                        setOpen(false);
                      }}
                      className="block rounded-lg bg-cobalt-soft px-2.5 py-2 text-[12px] font-semibold text-cobalt transition hover:bg-teal-100"
                    >
                      + Isi Kuota / Upgrade
                    </Link>
                    <Link
                      href="/akun"
                      className="block rounded-lg px-2.5 py-2 text-[12px] font-medium text-zinc-700 transition hover:bg-canvas"
                    >
                      Akun &amp; riwayat
                    </Link>
                    <LogoutButton className="block w-full rounded-lg px-2.5 py-2 text-left text-[12px] hover:bg-canvas" />
                  </div>
                  <p className="border-t border-line px-3.5 py-2 text-[10.5px] text-zinc-400">
                    Paket Sprint: {rupiah(49_000)} · 30 hari
                  </p>
                </div>
              ) : null}
            </div>
          )}

          <button
            type="button"
            onClick={() => setNavOpen((value) => !value)}
            aria-label={navOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={navOpen}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-zinc-600 transition hover:border-zinc-300 sm:hidden"
          >
            {navOpen ? <IconX className="h-4 w-4" /> : <IconMenu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {navOpen ? (
        <nav className="border-t border-line bg-white px-4 py-2 sm:hidden" aria-label="Navigasi utama">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`block rounded-lg px-3 py-2.5 text-[13px] font-medium ${
                isActive(item.href) ? "bg-canvas text-cobalt" : "text-muted"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export default Navbar;
