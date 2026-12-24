import { NextResponse } from "next/server";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();

  const { data: quest } = await admin
    .from("quests")
    .select("id, status, capacity, quest_participants(id)")
    .eq("id", id)
    .maybeSingle();
  if (!quest || quest.status !== "published") return jsonError("Quest not available", 404);

  const { data: existing } = await admin
    .from("quest_participants")
    .select("id")
    .eq("quest_id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (existing) return NextResponse.json({ participant: existing, alreadyJoined: true });

  const count = Array.isArray(quest.quest_participants) ? quest.quest_participants.length : 0;
  if (quest.capacity && count >= quest.capacity) return jsonError("Quest is full", 409);

  const { data, error } = await admin
    .from("quest_participants")
    .insert({ quest_id: id, user_id: auth.user.id })
    .select("*")
    .single();
  if (error) return jsonError("Failed to join quest", 500);
  return NextResponse.json({ participant: data }, { status: 201 });
}
