"use client";

import type { Rarity } from "@/types";
import { useApp } from "@/context/AppContext";

const RARITY_COLORS: Record<Rarity, string> = {
  common: "bg-rarity-common",
  rare: "bg-rarity-rare",
  epic: "bg-rarity-epic",
  legendary: "bg-rarity-legendary",
};

/** Rarity is always shown with a text label, never colour alone. */
export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const { t } = useApp();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 font-display text-[11px] font-semibold text-white shadow-[0_2px_0_0_#1B2A4A] ${RARITY_COLORS[rarity]}`}
    >
      <span aria-hidden>◆</span>
      {t(`rarity_${rarity}`)}
    </span>
  );
}

export function SkillTag({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full border-2 border-ink/15 bg-sky/10 px-2.5 py-1 text-xs font-bold text-sky">
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useApp();
  const styles: Record<string, string> = {
    approved: "bg-mint/20 text-[#12803c] border-mint",
    submitted: "bg-sun/30 text-amber border-amber",
    under_review: "bg-sun/30 text-amber border-amber",
    needs_revision: "bg-sun/30 text-amber border-amber",
    rejected: "bg-coral/15 text-coral border-coral",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-xs font-bold ${
        styles[status] ?? "border-hairline bg-canvas text-secondary"
      }`}
    >
      {t(`status_${status}` as "status_submitted")}
    </span>
  );
}
