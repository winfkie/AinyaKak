import { SiteHeader } from "@/components/SiteHeader";
import { EssayScorer } from "@/components/EssayScorer";

// Status login & kuota dibaca dari cookie: jangan diprasimpan sebagai HTML statis.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cek Esai Beasiswa — esaid",
  description: "Nilai esai beasiswa per paragraf. Skor 0–100, catatan revisi, dan draf rewrite.",
};

export default function EsaiPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <EssayScorer />
      </main>
    </div>
  );
}
