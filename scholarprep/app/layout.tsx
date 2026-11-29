import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ScholarPrep — Skor Esai & Simulasi Wawancara Beasiswa",
  description:
    "Nilai esai beasiswa per paragraf dan latih wawancara dengan panelis AI. Skor 0-100, catatan kelemahan, draf rewrite, dan laporan penilaian.",
  keywords: [
    "beasiswa",
    "esai beasiswa",
    "simulasi wawancara",
    "LPDP",
    "Chevening",
    "IISMA",
    "ScholarPrep",
  ],
  authors: [{ name: "ScholarPrep" }],
  openGraph: {
    title: "ScholarPrep — Skor Esai & Simulasi Wawancara Beasiswa",
    description:
      "Esaimu dinilai, wawancaramu diuji — sebelum panelis asli. Skor 0-100, analisis per paragraf, dan laporan penilaian.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1E3A8A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${sans.variable} ${serif.variable}`}>
      <body className="min-h-dvh bg-canvas font-sans">{children}</body>
    </html>
  );
}
