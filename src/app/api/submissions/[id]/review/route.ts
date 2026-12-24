import { NextResponse } from "next/server";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { ReviewSubmissionSchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = ReviewSubmissionSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid review data");
  const { decision, comment } = parsed.data;

  const admin = supabaseAdmin();
  const { data: submission } = await admin.from("quest_submissions").select("*").eq("id", id).maybeSingle();
  if (!submission) return jsonError("Not found", 404);

  const { data: quest } = await admin
    .from("quests")
    .select("id, organization_id, points_reward, title")
    .eq("id", submission.quest_id)
    .maybeSingle();
  if (!quest) return jsonError("Quest not found", 404);

  // Server-side authorization: organization member, moderator or admin.
  let authorized = auth.profile.role === "admin" || auth.profile.role === "moderator";
  if (!authorized) {
    const { data: member } = await admin
      .from("organization_members")
      .select("id")
      .eq("organization_id", quest.organization_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    authorized = !!member;
  }
  if (!authorized) return jsonError("Forbidden", 403);
  if (submission.user_id === auth.user.id && auth.profile.role === "explorer") return jsonError("Forbidden: cannot review own submission", 403);

  // Final states cannot be reviewed again (protects against double rewards).
  if (submission.status === "approved" || submission.status === "rejected") {
    return NextResponse.json({ submission, alreadyFinal: true });
  }

  const now = new Date().toISOString();
  const { data: updated, error } = await admin
    .from("quest_submissions")
    .update({ status: decision, reviewer_id: auth.user.id, review_comment: comment ?? null, reviewed_at: now })
    .eq("id", id)
    .select("*")
    .single();
  if (error) return jsonError("Review failed", 500);

  if (decision === "approved") {
    const reward = Math.max(0, Math.min(150, quest.points_reward ?? 0));
    if (reward > 0) {
      // Unique partial index impact_reward_once guarantees one reward per submission.
      const { error: txError } = await admin.from("impact_transactions").insert({
        user_id: submission.user_id,
        quest_submission_id: id,
        points: reward,
        transaction_type: "quest_reward",
        note: quest.title,
      });
      if (txError && txError.code !== "23505") {
        console.error("reward insert failed", txError);
        return jsonError("Points attribution failed", 500);
      }
    }

    const { data: qs } = await admin.from("quest_skills").select("skill_id").eq("quest_id", quest.id);
    if (qs?.length) {
      const rows = qs.map((r: { skill_id: string }) => ({
        user_id: submission.user_id,
        skill_id: r.skill_id,
        quest_submission_id: id,
        organization_id: quest.organization_id,
      }));
      await admin.from("user_skills").insert(rows);
    }
  }

  await audit(auth.user.id, `submission_${decision}`, "quest_submission", id, {
    quest_id: quest.id,
    participant_id: submission.user_id,
    comment: comment ?? null,
  });

  return NextResponse.json({ submission: updated });
}
