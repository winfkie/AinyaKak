import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate">
              AI Pitch &amp; Defense Studio untuk founder muda, mahasiswa sidang, dan tim lomba bisnis.
              Latihan terstruktur dengan umpan balik real-time dan privasi terjaga.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sky-soft px-3 py-1 text-[11px] font-semibold text-sky-dark">
              <ShieldCheck className="h-3.5 w-3.5" /> Privacy-First &amp; QRIS Verified
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink">Produk</p>
            <ul className="mt-3 space-y-2 text-xs text-slate">
              <li><Link href="/studio" className="hover:text-sky-dark">Pitch Studio</Link></li>
              <li><Link href="/history" className="hover:text-sky-dark">Riwayat &amp; Skor</Link></li>
              <li><Link href="/pricing" className="hover:text-sky-dark">Paket &amp; Harga</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink">Kepercayaan &amp; Bantuan</p>
            <ul className="mt-3 space-y-2 text-xs text-slate">
              <li><Link href="/trust#privacy" className="hover:text-sky-dark">Kebijakan Privasi</Link></li>
              <li><Link href="/trust#faq" className="hover:text-sky-dark">FAQ &amp; Panduan</Link></li>
              <li><Link href="/trust#contact" className="hover:text-sky-dark">Hubungi Kami</Link></li>
              <li>
                <a
                  href="https://instagram.com/pethron.pitch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sky-dark hover:underline"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  @pethron.pitch
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-line pt-6 text-[11px] text-slate sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Pethron Studio. Hak cipta dilindungi.</p>
          <p>Dirancang untuk presentasi yang tenang, tajam, dan meyakinkan.</p>
        </div>
      </div>
    </footer>
  );
}
