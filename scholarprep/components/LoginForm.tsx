"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { IconAlert, IconArrowRight, IconCheck } from "./icons";
import { Spinner } from "./ui";

type Mode = "login" | "register";

interface LoginFormProps {
  next: string;
  configured: boolean;
}

export function LoginForm({ next, configured }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const supabase = supabaseBrowser();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabase) {
      setError("Login belum aktif. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.");
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError("Masukkan email valid dan kata sandi minimal 6 karakter.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        router.replace(next);
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        router.replace(next);
        router.refresh();
      } else {
        setNotice("Akun dibuat. Cek email untuk konfirmasi, lalu masuk kembali.");
        setMode("login");
      }
    } catch (err) {
      setError(readableError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    if (!supabase) {
      setError("Login belum aktif. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.");
      return;
    }

    setBusy(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (oauthError) {
      setError(readableError(oauthError));
      setBusy(false);
    }
  }

  return (
    <div className="card p-6 sm:p-7">
      <div className="mb-5 flex rounded-xl bg-canvas p-1 text-[12.5px] font-medium">
        {(["login", "register"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setMode(item);
              setError(null);
              setNotice(null);
            }}
            className={`flex-1 rounded-lg px-3 py-2 transition ${
              mode === item ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"
            }`}
          >
            {item === "login" ? "Masuk" : "Daftar"}
          </button>
        ))}
      </div>

      {!configured ? (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] leading-relaxed text-amber-800">
          Login belum dikonfigurasi. Tambahkan <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span> dan{" "}
          <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> di <span className="font-mono">.env.local</span>,
          lalu restart server.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="block">
          <span className="label">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@email.com"
            autoComplete="email"
            className="field"
            required
          />
        </label>

        <label className="block">
          <span className="label">Kata sandi</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimal 6 karakter"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="field"
            required
          />
        </label>

        {error ? (
          <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[12px] leading-relaxed text-rose-700">
            <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}

        {notice ? (
          <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[12px] leading-relaxed text-emerald-800">
            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{notice}</span>
          </p>
        ) : null}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner /> : null}
          {mode === "login" ? "Masuk" : "Buat akun"}
          {!busy ? <IconArrowRight className="h-4 w-4" /> : null}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        atau
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <button type="button" onClick={handleGoogle} className="btn-ghost w-full" disabled={busy}>
        <GoogleMark />
        Lanjutkan dengan Google
      </button>

      <p className="mt-5 text-center text-[11.5px] leading-relaxed text-slate-500">
        Dengan masuk, hasil latihan dan status akses tersimpan di akunmu. Data esai tidak dipublikasikan.
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.7l4-3Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
      />
    </svg>
  );
}

function readableError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const map: [RegExp, string][] = [
    [/invalid login credentials/i, "Email atau kata sandi salah."],
    [/email not confirmed/i, "Email belum dikonfirmasi. Cek kotak masukmu."],
    [/user already registered/i, "Email ini sudah terdaftar. Coba masuk."],
    [/password should be at least/i, "Kata sandi minimal 6 karakter."],
    [/rate limit|too many/i, "Terlalu banyak percobaan. Coba lagi beberapa saat."],
    [/provider is not enabled/i, "Login Google belum diaktifkan di dashboard Supabase."],
  ];
  for (const [pattern, text] of map) {
    if (pattern.test(message)) return text;
  }
  return message;
}
