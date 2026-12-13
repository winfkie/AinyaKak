import { IkonPanah } from "@/components/icons";

export function Penutup() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:pb-24">
      <div className="relative isolate overflow-hidden rounded-[32px] bg-tinta px-6 py-10 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-24 -z-10 h-64 w-64 rounded-full bg-kuning/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pola-titik absolute bottom-4 right-8 -z-10 h-24 w-40 opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-kuning/70">
              Mulai dari sisa hari ini
            </p>
            <h2 className="mt-2 max-w-[16ch] text-[30px] leading-[1.02] text-kuning sm:text-[38px]">
              Mau masak apa hari ini?
            </h2>
            <p className="mt-2 max-w-[40ch] text-[13px] leading-relaxed text-kertas/65">
              Isi bahan yang ada, biar kami yang mikir menunya. Gratis, tanpa akun.
            </p>
          </div>
          <a
            href="#cari"
            className="group inline-flex shrink-0 items-center justify-between gap-4 rounded-2xl bg-kuning px-5 py-3.5 text-[15px] font-bold text-tinta transition hover:bg-kuning/90 sm:min-w-[210px]"
          >
            Cek kulkasku
            <span className="grid h-8 w-8 place-items-center rounded-full bg-tinta text-kuning transition group-hover:translate-x-0.5">
              <IkonPanah className="h-4 w-4" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
