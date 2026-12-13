import { Suspense } from "react";

import { SiteHeader } from "@/components/site-header";
import { ambilPengguna } from "@/lib/supabase/server";

/** Bagian header yang butuh sesi; di-stream di dalam <Suspense>. */
async function KepalaDenganAkun() {
  return <SiteHeader pengguna={await ambilPengguna()} />;
}

export function SiteHeaderDinamis() {
  return (
    <Suspense fallback={<SiteHeader pengguna={null} />}>
      <KepalaDenganAkun />
    </Suspense>
  );
}
