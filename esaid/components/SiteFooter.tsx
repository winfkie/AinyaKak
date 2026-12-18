import Link from "next/link";
import { Wordmark } from "./Wordmark";

const INSTAGRAM = "https://www.instagram.com/esaid.beasiswa";

const LEGAL = [
  { href: "/panduan-penilaian", label: "Panduan Penilaian" },
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
  { href: "/kontak", label: "Kontak Bantuan" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between md:gap-8">
          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
            <Wordmark size="md" />
            <p className="max-w-md text-[12px] leading-relaxed text-muted md:border-l md:border-line md:pl-4">
              Platform persiapan esai dan simulasi wawancara beasiswa dengan penilaian terukur.
            </p>
          </div>

          <nav aria-label="Informasi" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted">
            {LEGAL.map((item, i) => (
              <span key={item.href} className="flex items-center gap-4">
                {i > 0 ? <span aria-hidden className="text-line">·</span> : null}
                <Link href={item.href} className="transition hover:text-cobalt">
                  {item.label}
                </Link>
              </span>
            ))}
            <span className="flex items-center gap-4">
              <span aria-hidden className="text-line">·</span>
              <a
                href={INSTAGRAM}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="esaid di Instagram"
                className="transition hover:text-cobalt"
              >
                Instagram
              </a>
            </span>
          </nav>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-line py-4 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 esaid. Seluruh hak dilindungi.</p>
          <p>Pembayaran instan via QRIS</p>
        </div>
      </div>
    </footer>
  );
}
