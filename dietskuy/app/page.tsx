import { Suspense } from "react";

import { CaraKerja } from "@/components/cara-kerja";
import { HeroFinder } from "@/components/hero-finder";
import { Penutup } from "@/components/penutup";
import { lihatJatah } from "@/lib/jatah-foto";
import { ambilPengguna } from "@/lib/supabase/server";

/** Hero yang tahu status login + sisa jatah foto; di-stream supaya sisa halaman tetap statis. */
async function HeroDenganAkun() {
  const pengguna = await ambilPengguna();

  if (!pengguna) return <HeroFinder />;

  const jatah = await lihatJatah();
  return <HeroFinder sudahMasuk jatahFoto={jatah} />;
}

export default function Home() {
  return (
    <main id="konten" className="flex-1">
      <Suspense fallback={<HeroFinder />}>
        <HeroDenganAkun />
      </Suspense>
      <CaraKerja />
      <Penutup />
    </main>
  );
}
