"use client";

import { Globe } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { LANGUAGES } from "@/i18n/dictionaries";
import type { Language } from "@/types";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useApp();
  return (
    <label className={`inline-flex items-center gap-2 ${compact ? "" : "rounded-xl border border-hairline bg-surface px-3"}`}>
      <Globe className="h-4 w-4 text-secondary" aria-hidden />
      <span className="sr-only">{t("changeLanguage")}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Language)}
        aria-label={t("changeLanguage")}
        className={`${compact ? "min-h-[36px]" : "min-h-[44px]"} bg-transparent pe-1 text-sm text-primary focus:outline-none`}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
