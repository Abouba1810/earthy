"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isRtl, translate, type TranslationKey } from "@/i18n/dictionaries";
import type { Language, Profile } from "@/types";

type Toast = { id: number; message: string; kind: "success" | "error" | "info" };

type AppContextValue = {
  lang: Language;
  setLang: (l: Language) => void;
  dir: "ltr" | "rtl";
  t: (key: TranslationKey) => string;
  session: Session | null;
  profile: Profile | null;
  authLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  toasts: Toast[];
  toast: (message: string, kind?: Toast["kind"]) => void;
};

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("fr");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const setLang = useCallback((l: Language) => {
    setLangState(l);
    try {
      localStorage.setItem("earthy-lang", l);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("earthy-lang") as Language | null;
      if (saved === "fr" || saved === "en" || saved === "ar") setLangState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = isRtl(lang) ? "rtl" : "ltr";
  }, [lang]);

  const loadProfile = useCallback(async (userId: string) => {
    const { supabaseBrowser } = await import("@/lib/supabase/client");
    const { data } = await supabaseBrowser.from("profiles").select("*").eq("id", userId).maybeSingle();
    let prof = (data as Profile | null) ?? null;
    if (!prof) {
      // Profile may be missing on older accounts: the server API creates it.
      try {
        const { authHeaders } = await import("@/lib/api");
        const res = await fetch("/api/profile", { headers: await authHeaders() });
        if (res.ok) prof = ((await res.json()) as { profile: Profile }).profile;
      } catch {}
    }
    setProfile(prof);
    if (prof?.preferred_language && ["fr", "en", "ar"].includes(prof.preferred_language)) {
      // Keep the language chosen by the user if profile has one.
      setLangState((prev) => {
        try {
          const local = localStorage.getItem("earthy-lang");
          return (local as Language | null) ?? (prof!.preferred_language as Language) ?? prev;
        } catch {
          return prof!.preferred_language as Language;
        }
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    (async () => {
      try {
        // Lazy import keeps the Supabase library out of the first page bundle.
        const { supabaseBrowser } = await import("@/lib/supabase/client");
        const { data } = await supabaseBrowser.auth.getSession();
        if (!active) return;
        setSession(data.session);
        setAuthLoading(false);
        if (data.session?.user) loadProfile(data.session.user.id);
        const { data: sub } = supabaseBrowser.auth.onAuthStateChange((_event, s) => {
          setSession(s);
          if (s?.user) loadProfile(s.user.id);
          else setProfile(null);
        });
        unsubscribe = () => sub.subscription.unsubscribe();
        if (!active) unsubscribe();
      } catch {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (session?.user) await loadProfile(session.user.id);
  }, [session, loadProfile]);

  const signOut = useCallback(async () => {
    const { supabaseBrowser } = await import("@/lib/supabase/client");
    await supabaseBrowser.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const toast = useCallback((message: string, kind: Toast["kind"] = "info") => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3500);
  }, []);

  // Stable reference per language: pages that list t in their effect deps must not refetch on every context change.
  const t = useCallback((key: TranslationKey) => translate(lang, key), [lang]);

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      dir: isRtl(lang) ? "rtl" : "ltr",
      t,
      session,
      profile,
      authLoading,
      refreshProfile,
      signOut,
      toasts,
      toast,
    }),
    [lang, setLang, t, session, profile, authLoading, refreshProfile, signOut, toasts, toast]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
