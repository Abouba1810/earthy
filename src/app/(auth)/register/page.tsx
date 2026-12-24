"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, Compass } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/Button";
import { LANGUAGES } from "@/i18n/dictionaries";
import type { Language } from "@/types";

type AccountType = "explorer" | "organization";

const ORG_CATEGORIES = ["ngo", "training", "workshop", "event", "community", "environment", "education", "culture", "other"] as const;

export default function RegisterPage() {
  const { t, lang, setLang, toast } = useApp();
  const router = useRouter();
  const [accountType, setAccountType] = useState<AccountType>("explorer");
  const [orgName, setOrgName] = useState("");
  const [orgCategory, setOrgCategory] = useState<string>("ngo");
  const [form, setForm] = useState({ display_name: "", username: "", email: "", password: "", language: lang, is_minor: false, terms: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // The landing page links here with ?type=org for NGO, trainer and event-host accounts.
  useEffect(() => {
    if (window.location.search.includes("type=org")) setAccountType("organization");
  }, []);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.display_name.trim()) {
      setError(t("displayNameRequired"));
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(form.username)) {
      setError(t("usernameInvalid"));
      return;
    }
    if (accountType === "organization" && orgName.trim().length < 2) {
      setError(t("orgNameRequired"));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError(t("emailInvalid"));
      return;
    }
    if (form.password.length < 8) {
      setError(t("passwordTooShort"));
      return;
    }
    if (!form.terms) {
      setError(t("termsRequired"));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          is_minor: accountType === "organization" ? false : form.is_minor,
          language: form.language,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        const code = data?.error ?? "";
        if (code === "username_taken") setError(t("usernameTaken"));
        else if (code === "email_taken") setError(t("emailTaken"));
        else if (code === "weak_password") setError(t("passwordTooShort"));
        else if (code === "rate_limited") setError(t("tooManyAttempts"));
        else setError(t("registerFailed"));
        return;
      }
      const { error: signInErr } = await supabaseBrowser.auth.signInWithPassword({ email: form.email.trim().toLowerCase(), password: form.password });
      if (signInErr) {
        setError(t("registerFailed"));
        return;
      }
      setLang(form.language as Language);
      if (accountType === "organization") {
        // Create the organization right away; if it fails, the dashboard still shows the creation form.
        try {
          await apiFetch("/api/organizations", {
            method: "POST",
            body: JSON.stringify({ name: orgName.trim(), description: "", category: orgCategory }),
          });
        } catch {}
        toast(t("orgDashboard"), "success");
        router.replace("/organizations/dashboard");
        return;
      }
      toast(t("continue"), "success");
      router.replace("/explore");
    } catch {
      setError(t("registerFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 flex items-center gap-2 font-display text-lg font-semibold text-ink">
          <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-[3px] border-ink bg-surface shadow-toy-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mascot-512.jpg" alt="" width={44} height={44} className="h-full w-full scale-125 object-cover" />
          </span>
          Earthy
        </Link>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{t("register")}</h1>
        <p className="mt-1 text-sm text-secondary">{t("tagline")}</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <fieldset>
            <legend className="mb-1 block text-xs font-medium text-secondary">{t("accountType")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: "explorer", label: t("accountExplorer"), desc: t("accountExplorerDesc"), icon: Compass, bg: "bg-sky/15", color: "text-sky" },
                  { key: "organization", label: t("accountOrg"), desc: t("accountOrgDesc"), icon: Building2, bg: "bg-mint/20", color: "text-mint" },
                ] as const
              ).map(({ key, label, desc, icon: Icon, bg, color }) => {
                const on = accountType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setAccountType(key)}
                    className={`rounded-2xl border-[3px] p-3 text-start transition-all ${
                      on ? "border-ink bg-sun/60 shadow-toy-sm" : "border-ink/15 bg-surface hover:border-ink/40"
                    }`}
                  >
                    <span className={`mb-1.5 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink ${bg}`}>
                      <Icon className={`h-4 w-4 ${color}`} aria-hidden />
                    </span>
                    <span className="block font-display text-sm font-bold text-ink">{label}</span>
                    <span className="mt-0.5 block text-[11px] font-semibold leading-snug text-ink/65">{desc}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {accountType === "organization" && (
            <div className="space-y-3 rounded-2xl border-[3px] border-ink bg-surface p-3 shadow-toy-sm">
              <p className="text-xs font-semibold leading-relaxed text-ink/70">{t("orgAccountFieldsHint")}</p>
              <Field label={t("orgName")}>
                <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("orgCategory")}>
                <select value={orgCategory} onChange={(e) => setOrgCategory(e.target.value)} className={inputCls}>
                  {ORG_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`orgCat_${c}` as "orgCat_other")}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}

          <Field label={t("displayName")}>
            <input required value={form.display_name} onChange={(e) => update("display_name", e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("username")}>
            <input required value={form.username} onChange={(e) => update("username", e.target.value)} className={inputCls} placeholder="explorer_01" autoComplete="username" />
          </Field>
          <Field label={t("email")}>
            <input type="email" required autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("password")}>
            <input type="password" required autoComplete="new-password" value={form.password} onChange={(e) => update("password", e.target.value)} className={inputCls} />
          </Field>
          <Field label={t("preferredLanguage")}>
            <select value={form.language} onChange={(e) => update("language", e.target.value as Language)} className={inputCls}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </Field>

          {accountType === "explorer" && (
            <label className="flex items-start gap-3 rounded-2xl border-2 border-ink/15 bg-surface p-3 text-sm font-semibold text-ink">
              <input type="checkbox" checked={form.is_minor} onChange={(e) => update("is_minor", e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
              <span>{t("minorLabel")}</span>
            </label>
          )}
          <label className="flex items-start gap-3 text-sm text-secondary">
            <input type="checkbox" checked={form.terms} onChange={(e) => update("terms", e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
            <span>
              {t("terms")}{" "}
              <Link href="/terms" className="text-accent underline">
                {t("termsLink")}
              </Link>
            </span>
          </label>

          {error && (
            <p className="rounded-2xl border-2 border-ink bg-coral/15 px-3 py-2 text-sm font-bold text-ink" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" loading={loading}>
            {t("register")}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-secondary">
          {t("hasAccount")}{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">
            {t("login")}
          </Link>
        </p>
      </div>
    </main>
  );
}

const inputCls =
  "min-h-[48px] w-full rounded-2xl border-2 border-ink/15 bg-surface px-4 text-[15px] font-semibold text-ink focus:border-accent focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-secondary">{label}</label>
      {children}
    </div>
  );
}
