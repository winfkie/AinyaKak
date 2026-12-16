import type { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { SiteFooter } from "./SiteFooter";

export function InfoPage({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 font-serif text-[28px] leading-tight tracking-tight text-carbon sm:text-[34px]">{title}</h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{intro}</p>
        <div className="mt-7 space-y-4 text-[13.5px] leading-relaxed text-zinc-700">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
