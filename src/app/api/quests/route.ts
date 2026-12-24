import { NextResponse } from "next/server";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { CreateQuestSchema, jsonError } from "@/lib/validation/schemas";
import { SYSTEM_ORG_ID } from "@/lib/local-quests/generator";

export const runtime = "nodejs";

export async function GET() {
  const admin = supabaseAdmin();
  const { data, error } = await admin
    .from("quests")
    .select(
      "id, organization_id, title, description, instructions, safety_notes, category, location_description, latitude, longitude, start_at, end_at, points_reward, capacity, status, created_at, organization:organizations(id, name, verification_status), quest_skills(skill:skills(id, name, name_en, name_ar)), quest_participants(id)"
    )
    .eq("status", "published")
    // Local quests belong to a zone: they are served by /api/local-quests only.
    .neq("organization_id", SYSTEM_ORG_ID)
    .order("created_at", { ascending: false });
  if (error) return jsonError("Failed to load quests", 500);

  const quests = (data ?? []).map((q: Record<string, unknown>) => {
    const qs = (q.quest_skills as { skill: { id: string; name: string; name_en?: string | null; name_ar?: string | null } | null }[] | null) ?? [];
    return {
      id: q.id,
      organization_id: q.organization_id,
      title: q.title,
      description: q.description,
      instructions: q.instructions,
      safety_notes: q.safety_notes,
      category: q.category,
      location_description: q.location_description,
      latitude: q.latitude,
      longitude: q.longitude,
      start_at: q.start_at,
      end_at: q.end_at,
      points_reward: q.points_reward,
      capacity: q.capacity,
      status: q.status,
      created_at: q.created_at,
      organization: q.organization,
      skills: qs.map((x) => x.skill).filter(Boolean),
      participants: Array.isArray(q.quest_participants) ? q.quest_participants.length : 0,
    };
  });
  return NextResponse.json({ quests });
}

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = CreateQuestSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid quest data");
  const input = parsed.data;
  const admin = supabaseAdmin();

  const { data: member } = await admin
    .from("organization_members")
    .select("id")
    .eq("organization_id", input.organization_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!member) return jsonError("Forbidden: not a member of this organization", 403);

  const { skill_ids, ...quest } = input;
  const { data, error } = await admin.from("quests").insert(quest).select("*").single();
  if (error || !data) return jsonError("Failed to create quest", 500);
  if (skill_ids.length) {
    await admin.from("quest_skills").insert(skill_ids.map((sid) => ({ quest_id: data.id, skill_id: sid })));
  }
  return NextResponse.json({ quest: data }, { status: 201 });
}
