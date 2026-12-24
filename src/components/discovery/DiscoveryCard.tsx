"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MapPin, RotateCcw } from "lucide-react";
import type { Discovery } from "@/types";
import { useApp } from "@/context/AppContext";
import { RarityBadge, SkillTag } from "@/components/ui/Indicators";

type Props = {
  discovery: Discovery & { lat?: number | null; lon?: number | null; localSrc?: string | null };
  authorName?: string | null;
  flipOnClick?: boolean;
  actions?: React.ReactNode;
  compact?: boolean;
};

/** Collectible Earthy card. Front = photo, back = details. */
export function DiscoveryCard({ discovery, authorName, flipOnClick = true, actions, compact }: Props) {
  const { t, lang } = useApp();
  const reduce = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const img = discovery.localSrc ?? discovery.image_url ?? null;
  const date = new Date(discovery.created_at).toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const categoryKey = discovery.category === "other" ? "cat_other" : (`cat_${discovery.category}` as const);

  return (
    <div className={`perspective ${compact ? "h-64" : "h-[26rem]"}`}>
      <motion.div
        className="preserve-3d relative h-full w-full"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: reduce ? 0 : 0.45, ease: "easeInOut" }}
      >
        {/* Front */}
        <div
          className={`backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-3xl border-[3px] border-ink bg-surface shadow-toy ${
            flipOnClick ? "cursor-pointer" : ""
          }`}
          onClick={flipOnClick ? () => setFlipped(true) : undefined}
        >
          <div className="relative flex-1 overflow-hidden border-b-[3px] border-ink bg-canvas">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt={discovery.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-xs font-bold text-secondary">{t("capture")}</div>
            )}
            <div className="absolute start-3 top-3">
              <RarityBadge rarity={discovery.rarity} />
            </div>
            {(discovery as { sync?: string }).sync === "pending" && (
              <span className="absolute end-3 top-3 rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-[11px] font-extrabold text-ink">
                {t("syncPending")}
              </span>
            )}
          </div>
          <div className="space-y-1 p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-sky">{t(categoryKey)}</p>
            <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-ink">{discovery.title}</h3>
            <p className="text-xs font-semibold text-secondary">
              {authorName ? `${authorName} · ` : ""}
              {date}
            </p>
          </div>
        </div>

        {/* Back */}
        <div
          className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col overflow-hidden rounded-3xl border-[3px] border-ink bg-surface p-4 shadow-toy"
          onClick={flipOnClick && flipped ? () => setFlipped(false) : undefined}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-ink">{discovery.title}</h3>
            {flipOnClick && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFlipped(false);
                }}
                aria-label={t("flipCard")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-canvas text-ink"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
          <p className="mt-2 flex-1 overflow-y-auto text-[13px] leading-relaxed text-ink">{discovery.description}</p>
          {discovery.fun_fact && (
            <p className="mt-2 rounded-xl border-2 border-amber/40 bg-sun/20 p-2.5 text-xs leading-relaxed text-ink">
              <span className="font-bold text-amber">✦ </span>
              {discovery.fun_fact}
            </p>
          )}
          {discovery.tags?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {discovery.tags.map((tag) => (
                <SkillTag key={tag} label={`#${tag}`} />
              ))}
            </div>
          )}
          {(discovery.public_location || discovery.lat) && (
            <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-secondary">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {discovery.public_location ?? t("approximateLocation")}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
            {flipOnClick && (
              <button onClick={() => setFlipped(true)} className="text-xs font-bold text-sky">
                {t("flipCard")}
              </button>
            )}
            {actions}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
