import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { levelFor } from "@/lib/permissions/roles";
import type { ImpactSummary } from "@/types";

export async function buildImpactSummary(userId: string): Promise<ImpactSummary> {
  const admin = supabaseAdmin();

  const [{ data: txs }, { data: userSkills }, { data: subs }, { data: discoveries }] = await Promise.all([
    admin.from("impact_transactions").select("id, points, transaction_type, created_at, note, quest_submission_id").eq("user_id", userId).order("created_at", { ascending: false }),
    admin.from("user_skills").select("id, skill_id, quest_submission_id, organization_id, validated_at, skill:skills(id, name, name_en, name_ar)").eq("user_id", userId).order("validated_at", { ascending: false }),
    admin
      .from("quest_submissions")
      .select("id, quest_id, reviewed_at, quest:quests(id, title, organization_id, points_reward, organization:organizations(id, name))")
      .eq("user_id", userId)
      .eq("status", "approved")
      .order("reviewed_at", { ascending: false }),
    admin.from("discoveries").select("id, category").eq("user_id", userId).eq("archived", false),
  ]);

  const transactions = (txs ?? []) as { id: string; points: number; transaction_type: string; created_at: string; note: string | null; quest_submission_id: string | null }[];
  const points = transactions.reduce((sum, t) => sum + t.points, 0);
  const { level, nextAt } = levelFor(points);

  const skillsRaw = (userSkills ?? []) as unknown as {
    id: string;
    skill_id: string;
    quest_submission_id: string;
    organization_id: string | null;
    validated_at: string;
    skill: { id: string; name: string; name_en: string | null; name_ar: string | null } | null;
  }[];

  const approved = (subs ?? []) as unknown as {
    id: string;
    quest_id: string;
    reviewed_at: string | null;
    quest: { id: string; title: string; organization_id: string; points_reward: number; organization: { id: string; name: string } | null } | null;
  }[];

  const orgIds = new Set<string>();
  const contributions = approved.map((s) => {
    const orgId = s.quest?.organization?.id ?? s.quest?.organization_id ?? null;
    if (orgId) orgIds.add(orgId);
    const reward = transactions.find((t) => t.quest_submission_id === s.id && t.transaction_type === "quest_reward");
    return {
      id: s.id,
      quest_title: s.quest?.title ?? "",
      organization_name: s.quest?.organization?.name ?? "",
      points: reward?.points ?? 0,
      validated_at: s.reviewed_at ?? "",
      skills: skillsRaw
        .filter((us) => us.quest_submission_id === s.id)
        .map((us) => us.skill?.name ?? "")
        .filter(Boolean),
    };
  });

  const seen = new Set<string>();
  const skills = skillsRaw
    .filter((us) => {
      if (seen.has(us.skill_id)) return false;
      seen.add(us.skill_id);
      return true;
    })
    .map((us) => ({
      id: us.skill_id,
      name: us.skill?.name ?? "",
      name_en: us.skill?.name_en ?? null,
      name_ar: us.skill?.name_ar ?? null,
      validated_at: us.validated_at,
      organization_id: us.organization_id,
      submission_id: us.quest_submission_id,
    }));

  const disc = (discoveries ?? []) as { category: string }[];
  const domains = Array.from(new Set(disc.map((d) => d.category)));

  return {
    points,
    level,
    nextLevelAt: nextAt,
    validatedMissions: approved.length,
    organizationsCount: orgIds.size,
    domains,
    skills,
    contributions,
    transactions: transactions.map((t) => ({ id: t.id, points: t.points, transaction_type: t.transaction_type, created_at: t.created_at, note: t.note })),
    discoveries: disc.length,
  };
}
