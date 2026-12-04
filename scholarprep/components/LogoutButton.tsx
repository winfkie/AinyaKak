"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Spinner } from "./ui";

export function LogoutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    const supabase = supabaseBrowser();
    if (!supabase || busy) return;
    setBusy(true);
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={busy}
      className={`text-[12px] font-medium text-slate-500 transition hover:text-ink ${className}`}
    >
      {busy ? <Spinner /> : null}
      Keluar
    </button>
  );
}
