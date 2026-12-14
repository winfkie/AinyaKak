import { SiteHeader } from "@/components/SiteHeader";
import { InterviewSim } from "@/components/InterviewSim";

export const metadata = {
  title: "Simulasi Wawancara Beasiswa — ScholarPrep",
  description: "Tujuh pertanyaan adaptif dari panelis AI, plus laporan penilaian dan langkah perbaikan.",
};

export default function WawancaraPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <InterviewSim />
      </main>
    </div>
  );
}
