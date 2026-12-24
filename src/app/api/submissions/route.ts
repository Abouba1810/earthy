import { NextResponse } from "next/server";
import { getAuthContext, rateLimit, supabaseAdmin } from "@/lib/supabase/server";
import { SubmitContributionSchema, jsonError } from "@/lib/validation/schemas";
import { uploadImage } from "@/lib/supabase/storage";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode");

  // Review queue for organizations (members) and moderators/admins.
  if (mode === "review") {
    let orgIds: string[] = [];
    if (auth.profile.role === "admin" || auth.profile.role === "moderator") {
      const { data: allOrgs } = await admin.from("organizations").select("id");
      orgIds = (allOrgs ?? []).map((o: { id: string }) => o.id);
    } else {
      const { data: memberships } = await admin.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
      orgIds = (memberships ?? []).map((m: { organization_id: string }) => m.organization_id);
    }
    if (!orgIds.length) return NextResponse.json({ submissions: [] });
    const { data: quests } = await admin.from("quests").select("id, title, points_reward, organization_id").in("organization_id", orgIds);
    const questIds = (quests ?? []).map((q: { id: string }) => q.id);
    if (!questIds.length) return NextResponse.json({ submissions: [] });
    const { data, error } = await admin
      .from("quest_submissions")
      .select("*, quest:quests(id, title, points_reward, organization_id), profile:profiles!user_id(username, display_name)")
      .in("quest_id", questIds)
      .order("submitted_at", { ascending: false })
      .limit(200);
    if (error) return jsonError("Failed to load submissions", 500);
    return NextResponse.json({ submissions: data ?? [] });
  }

  // Own submissions.
  const { data, error } = await admin
    .from("quest_submissions")
    .select("*, quest:quests(id, title, points_reward, organization_id)")
    .eq("user_id", auth.user.id)
    .order("submitted_at", { ascending: false });
  if (error) return jsonError("Failed to load submissions", 500);
  return NextResponse.json({ submissions: data ?? [] });
}

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  if (!rateLimit(`submission:${auth.user.id}`, 30, 60 * 60 * 1000)) return jsonError("Rate limit reached", 429);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = SubmitContributionSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid submission data");
  const input = parsed.data;
  const admin = supabaseAdmin();

  // Idempotent offline sync.
  if (input.client_id) {
    const { data: existing } = await admin
      .from("quest_submissions")
      .select("*, quest:quests(id, title, points_reward, organization_id)")
      .eq("client_id", input.client_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (existing) return NextResponse.json({ submission: existing, duplicate: true });
  }

  const { data: quest } = await admin.from("quests").select("id, status").eq("id", input.quest_id).maybeSingle();
  if (!quest || quest.status !== "published") return jsonError("Quest not available", 404);

  if (!input.description.trim() && !input.proof_image) return jsonError("Add a description or a proof photo");

  let proofUrl: string | null = null;
  if (input.proof_image) {
    const up = await uploadImage(input.proof_image, `submissions/${auth.user.id}`);
    if ("error" in up) return jsonError(up.error);
    proofUrl = up.url;
  }

  // Ensure the user is registered as participant.
  await admin.from("quest_participants").upsert({ quest_id: input.quest_id, user_id: auth.user.id }, { onConflict: "quest_id,user_id", ignoreDuplicates: true });

  const { data, error } = await admin
    .from("quest_submissions")
    .insert({
      client_id: input.client_id ?? null,
      quest_id: input.quest_id,
      user_id: auth.user.id,
      description: input.description,
      proof_image_url: proofUrl,
      status: "submitted",
    })
    .select("*, quest:quests(id, title, points_reward, organization_id)")
    .single();
  if (error) return jsonError("Failed to save submission", 500);
  return NextResponse.json({ submission: data }, { status: 201 });
}
