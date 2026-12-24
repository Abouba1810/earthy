"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/Button";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";

export default function LoginPage() {
  const { t, toast } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error: err } = await supabaseBrowser.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setLoading(false);
    if (err) {
      setError(t("invalidCredentials"));
      return;
    }
    toast(t("login"), "success");
    router.replace("/explore");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-[3px] border-ink bg-surface shadow-toy-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/mascot-512.jpg" alt="" width={44} height={44} className="h-full w-full scale-125 object-cover" />
            </span>
            Earthy
          </Link>
          <LanguageSwitcher compact />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{t("login")}</h1>
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium text-secondary">
              {t("email")}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border-2 border-ink/15 bg-surface px-4 text-[15px] font-semibold text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-secondary">
              {t("password")}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border-2 border-ink/15 bg-surface px-4 text-[15px] font-semibold text-ink focus:border-accent focus:outline-none"
            />
          </div>
          {error && (
            <p className="rounded-2xl border-2 border-ink bg-coral/15 px-3 py-2 text-sm font-bold text-ink" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {t("login")}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-secondary">
          {t("noAccount")}{" "}
          <Link href="/register" className="font-medium text-accent hover:underline">
            {t("register")}
          </Link>
        </p>
      </div>
    </main>
  );
}
