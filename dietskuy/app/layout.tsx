import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeaderDinamis } from "@/components/site-header-dinamis";
import "./globals.css";

const bricolage = localFont({
  src: "../public/fonts/bricolage-grotesque-latin.woff2",
  weight: "200 800",
  variable: "--font-bricolage",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const jakarta = localFont({
  src: "../public/fonts/plus-jakarta-sans-latin.woff2",
  weight: "300 800",
  variable: "--font-jakarta",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const deskripsi =
  "Tulis bahan sisa di kulkas, pilih profil, dan dapat 3 rekomendasi resep lengkap dengan bahan, langkah, kalori, serta nutrisi per porsi.";

export const metadata: Metadata = {
  title: {
    default: "dietskuy — 3 resep dari isi kulkasmu",
    template: "%s · dietskuy",
  },
  description: deskripsi,
  applicationName: "dietskuy",
  keywords: ["resep dari isi kulkas", "masak anak kos", "resep diet", "kalori resep", "dietskuy"],
  openGraph: {
    title: "dietskuy — 3 resep dari isi kulkasmu",
    description: deskripsi,
    locale: "id_ID",
    type: "website",
    siteName: "dietskuy",
  },
  twitter: {
    card: "summary_large_image",
    title: "dietskuy — 3 resep dari isi kulkasmu",
    description: deskripsi,
  },
};

export const viewport: Viewport = {
  themeColor: "#F4EBDF",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${bricolage.variable} ${jakarta.variable} h-full`}>
      <body className="tekstur flex min-h-full flex-col bg-kulkas font-sans text-tinta antialiased">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-tinta focus:px-4 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-kuning"
        >
          Lewati ke konten
        </a>
        <SiteHeaderDinamis />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
