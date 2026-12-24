import type { ImpactSummary } from "@/types";

export const LEVELS = [
  { key: "explorer", min: 0 },
  { key: "contributor", min: 300 },
  { key: "changemaker", min: 600 },
  { key: "impact_leader", min: 1000 },
] as const;

export type LevelKey = (typeof LEVELS)[number]["key"];

export function levelFor(points: number): { level: LevelKey; nextAt: number | null; progress: number } {
  let current: LevelKey = "explorer";
  let nextAt: number | null = LEVELS[1].min;
  let prevMin = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (points >= LEVELS[i].min) {
      current = LEVELS[i].key;
      prevMin = LEVELS[i].min;
      nextAt = i + 1 < LEVELS.length ? LEVELS[i + 1].min : null;
    }
  }
  const progress = nextAt === null ? 1 : Math.min(1, Math.max(0, (points - prevMin) / (nextAt - prevMin)));
  return { level: current, nextAt, progress };
}

export function levelRank(level: string): number {
  return LEVELS.findIndex((l) => l.key === level);
}

export function isEligibleFor(minimumLevel: string, summary: Pick<ImpactSummary, "level">): boolean {
  if (!minimumLevel || minimumLevel === "explorer") return true;
  return levelRank(summary.level) >= levelRank(minimumLevel);
}

export const RARITY_ORDER = ["common", "rare", "epic", "legendary"] as const;

/** Transparent rarity rules. AI output alone never yields more than common/rare. */
export function computeRarity(input: {
  category: string;
  confidence: number;
  approvedCommunity: boolean;
  hasSpecialTag?: boolean;
  collectionSize: number;
}): (typeof RARITY_ORDER)[number] {
  let score = 0;
  if (input.category === "heritage" || input.category === "art") score += 1;
  if (input.category === "event") score += 1;
  if (input.hasSpecialTag) score += 1;
  if (input.approvedCommunity) score += 2;
  if (input.collectionSize >= 10) score += 1;
  if (score >= 4) return "legendary";
  if (score >= 3) return "epic";
  if (score >= 1) return "rare";
  return "common";
}

/** Round coordinates to ~1 km for public display. */
export function approximateCoords(lat: number, lon: number): { lat: number; lon: number } {
  return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 };
}
