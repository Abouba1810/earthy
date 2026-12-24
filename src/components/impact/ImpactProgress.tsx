"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Trophy } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { levelFor } from "@/lib/permissions/roles";
import type { Language } from "@/types";

export function ImpactProgress({ points }: { points: number }) {
  const { t } = useApp();
  const reduce = useReducedMotion();
  const { level, nextAt, progress } = levelFor(points);
  return (
    <div className="card-toy p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-sun shadow-[0_2px_0_0_#1B2A4A]">
            <Trophy className="h-4 w-4 text-ink" aria-hidden />
          </span>
          {t(`level_${level}` as "level_explorer")}
        </span>
        <span className="rounded-full border-2 border-ink bg-canvas px-2.5 py-0.5 text-xs font-bold text-ink">
          {nextAt === null ? t("maxLevel") : `${points} / ${nextAt}`}
        </span>
      </div>
      <div
        className="h-4 w-full overflow-hidden rounded-full border-[3px] border-ink bg-canvas"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-sun via-amber to-mint"
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
      {nextAt !== null && <p className="mt-2 text-xs font-semibold text-secondary">{t("nextLevel")}</p>}
    </div>
  );
}

export function localizedSkill(
  s: { name: string; name_en?: string | null; name_ar?: string | null },
  lang: Language
): string {
  if (lang === "en" && s.name_en) return s.name_en;
  if (lang === "ar" && s.name_ar) return s.name_ar;
  return s.name;
}
