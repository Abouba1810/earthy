"use client";

import Link from "next/link";
import { CalendarClock, MapPin, Star } from "lucide-react";
import type { Quest } from "@/types";
import { useApp } from "@/context/AppContext";
import { localizedSkill } from "@/components/impact/ImpactProgress";

export function QuestCard({ quest, distanceKm }: { quest: Quest; distanceKm?: number | null }) {
  const { t, lang } = useApp();
  const distanceLabel =
    typeof distanceKm === "number"
      ? distanceKm < 1
        ? `${Math.round(distanceKm * 1000)} m`
        : `${new Intl.NumberFormat(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 1 }).format(distanceKm)} km`
      : null;
  const deadline = quest.end_at
    ? new Date(quest.end_at).toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "short" })
    : null;
  return (
    <Link
      href={`/quests/${quest.id}`}
      className="flex flex-col gap-2 rounded-3xl border-[3px] border-ink bg-surface p-4 shadow-toy transition-all hover:-translate-y-0.5 hover:shadow-toy-lg"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full border-2 border-ink bg-grape/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-grape">
          {quest.category}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 font-display text-sm font-semibold text-ink">
          <Star className="h-3.5 w-3.5 fill-ink text-ink" aria-hidden />+{quest.points_reward} {t("points")}
        </span>
      </div>
      <h3 className="font-display text-[16px] font-semibold leading-snug text-ink">{quest.title}</h3>
      <p className="line-clamp-2 text-[13px] font-medium text-secondary">{quest.description}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-secondary">
        {quest.organization?.name && <span className="text-ink">{quest.organization.name}</span>}
        {quest.location_description && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            {quest.location_description}
          </span>
        )}
        {distanceLabel && <span className="inline-flex items-center gap-1 rounded-full bg-sky/10 px-2 py-0.5 text-sky">{distanceLabel}</span>}
        {deadline && (
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden />
            {deadline}
          </span>
        )}
      </div>
      {quest.skills && quest.skills.length > 0 && (
        <p className="text-[11px] font-bold text-sky">{quest.skills.map((s) => localizedSkill(s, lang)).join(" · ")}</p>
      )}
    </Link>
  );
}
