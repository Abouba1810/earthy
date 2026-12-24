import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const PatchSchema = z.object({ status: z.enum(["published", "suspended", "completed", "draft"]) });

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = supabaseAdmin();
  const { data, error } = await admin
    .from("quests")
    .select(
      "id, organization_id, title, description, instructions, safety_notes, category, location_description, latitude, longitude, start_at, end_at, points_reward, capacity, status, created_at, min_age, organization:organizations(id, name, verification_status), quest_skills(skill:skills(id, name, name_en, name_ar)), quest_participants(id)"
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return jsonError("Not found", 404);
  const qs = (data.quest_skills as unknown as { skill: { id: string; name: string; name_en?: string | null; name_ar?: string | null } | null }[] | null) ?? [];
  const quest = {
    ...data,
    skills: qs.map((x) => x.skill).filter(Boolean),
    participants: Array.isArray(data.quest_participants) ? data.quest_participants.length : 0,
  };
  return NextResponse.json({ quest });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid status");

  const admin = supabaseAdmin();
  const { data: quest } = await admin.from("quests").select("organization_id").eq("id", id).maybeSingle();
  if (!quest) return jsonError("Not found", 404);
  const isMember = await admin
    .from("organization_members")
    .select("id")
    .eq("organization_id", quest.organization_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!isMember.data && auth.profile.role !== "admin") return jsonError("Forbidden", 403);

  const { data, error } = await admin.from("quests").update({ status: parsed.data.status }).eq("id", id).select("*").single();
  if (error) return jsonError("Update failed", 500);
  return NextResponse.json({ quest: data });
}
