"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import AuthModal from "./AuthModal";
import { getSupabaseClient } from "@/lib/supabase";
import { getAccount, saveAccount } from "@/lib/store";
import type { UserAccount } from "@/lib/types";

type AuthMode = "login" | "register";

interface AuthContextValue {
  account: UserAccount | null;
  ready: boolean;
  isLoggedIn: boolean;
  authMode: AuthMode | null;
  openAuth: (mode?: AuthMode, onSuccess?: () => void) => void;
  closeAuth: () => void;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(user: User | null): UserAccount | null {
  if (!user || !user.email) return null;
  const metaName =
    typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === "string" && user.user_metadata.name.trim()
        ? user.user_metadata.name.trim()
        : user.email.split("@")[0];

  const parsedTime = user.created_at ? Date.parse(user.created_at) : NaN;
  const createdAt = Number.isFinite(parsedTime) ? parsedTime : Date.now();
  const existing = getAccount();
  const sameUser = existing && existing.email.toLowerCase() === user.email.toLowerCase();

  return {
    id: user.id,
    name: metaName,
    email: user.email,
    password: sameUser ? existing.password : "",
    plan: sameUser ? existing.plan : "free",
    sessions: sameUser ? existing.sessions : [],
    guestMigrated: sameUser ? existing.guestMigrated : false,
    createdAt,
  };
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [ready, setReady] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);

  const syncUser = useCallback((user: User | null) => {
    const mapped = mapSupabaseUser(user);
    if (mapped) {
      saveAccount(mapped);
    }
    setAccount(mapped);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        setAccount(null);
        return;
      }
      syncUser(data.session?.user ?? null);
    } catch {
      setAccount(null);
    }
  }, [syncUser]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      await refresh();
      if (active) setReady(true);

      try {
        const supabase = getSupabaseClient();
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!active) return;
          syncUser(session?.user ?? null);
          setReady(true);
        });
        unsubscribe = () => data.subscription.unsubscribe();
      } catch {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [refresh, syncUser]);

  const openAuth = useCallback((mode: AuthMode = "login", onSuccess?: () => void) => {
    pendingRef.current = onSuccess ?? null;
    setAuthMode(mode);
  }, []);

  const closeAuth = useCallback(() => {
    pendingRef.current = null;
    setAuthMode(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.signOut();
    } finally {
      setAccount(null);
      window.dispatchEvent(new Event("pethron:sessions-changed"));
    }
  }, []);

  const handleSuccess = useCallback(async () => {
    await refresh();
    const cb = pendingRef.current;
    pendingRef.current = null;
    setAuthMode(null);
    if (cb) cb();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      account,
      ready,
      isLoggedIn: Boolean(account),
      authMode,
      openAuth,
      closeAuth,
      logout,
      refresh,
    }),
    [account, ready, authMode, openAuth, closeAuth, logout, refresh],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {authMode ? (
        <AuthModal mode={authMode} onClose={closeAuth} onSuccess={handleSuccess} />
      ) : null}
    </AuthContext.Provider>
  );
}
