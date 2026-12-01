"use client";

import { useActionState } from "react";

import type { HasilAuth } from "@/app/auth/actions";
import { IkonPanah } from "@/components/icons";

type Props = {
  mode: "masuk" | "daftar";
  aksi: (sebelumnya: HasilAuth, data: FormData) => Promise<HasilAuth>;
};

const KELAS_ISIAN =
  "w-full rounded-2xl border-2 border-garis bg-white px-4 py-3 text-[15px] text-tinta outline-none transition placeholder:text-tinta/35 focus:border-biru focus:ring-4 focus:ring-kuning/40";

export function FormAuth({ mode, aksi }: Props) {
  const [hasil, kirim, sedang] = useActionState(aksi, {} as HasilAuth);
  const mendaftar = mode === "daftar";

  return (
    <form action={kirim} className="mt-6 space-y-4" noValidate={false}>
      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-[12.5px] font-semibold text-tinta/70">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="nama@email.com"
          className={KELAS_ISIAN}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-[12.5px] font-semibold text-tinta/70">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete={mendaftar ? "new-password" : "current-password"}
          placeholder={mendaftar ? "Minimal 6 karakter" : "Password kamu"}
          className={KELAS_ISIAN}
        />
      </div>

      {hasil?.pesan ? (
        <p
          role="alert"
          className="rounded-2xl border-2 border-kuning bg-kuning-muda px-4 py-3 text-[13px] font-medium leading-relaxed text-biru-tua"
        >
          {hasil.pesan}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={sedang}
        className="group inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-tinta bg-kuning px-5 py-3.5 text-[15px] font-bold text-tinta shadow-[2px_2px_0_0_#232E38] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_#232E38] disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
      >
        {sedang ? "Sebentar ya…" : mendaftar ? "Buat akun" : "Masuk"}
        {sedang ? null : (
          <IkonPanah className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        )}
      </button>
    </form>
  );
}
