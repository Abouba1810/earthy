import { NextResponse } from "next/server";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { isEligibleFor } from "@/lib/permissions/roles";
import { buildImpactSummary } from "@/lib/impact/server";
import { UpdateApplicationSchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

/** A player applies to a published, not expired, not full opportunity. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const { data: opp } = await admin.from("opportunities").select("id, status, minimum_level, deadline, capacity, organization_id").eq("id", id).maybeSingle();
  if (!opp || opp.status !== "published") return jsonError("Opportunity not available", 404);
  if (opp.deadline && new Date(opp.deadline) < new Date()) return jsonError("Deadline passed", 410);

  const [{ data: existing }, appsRes, summary] = await Promise.all([
    admin.from("opportunity_applications").select("id, status").eq("opportunity_id", id).eq("user_id", auth.user.id).maybeSingle(),
    admin.from("opportunity_applications").select("status").eq("opportunity_id", id),
    buildImpactSummary(auth.user.id),
  ]);
  if (existing) return NextResponse.json({ application: existing, alreadyApplied: true });

  if (opp.capacity) {
    const active = (appsRes.data ?? []).filter((a: { status: string }) => a.status !== "rejected").length;
    if (active >= opp.capacity) return jsonError("Opportunity is full", 409);
  }
  if (!isEligibleFor(opp.minimum_level, summary)) return jsonError("Level requirement not met", 403);

  const { data, error } = await admin
    .from("opportunity_applications")
    .insert({ opportunity_id: id, user_id: auth.user.id, status: "applied" })
    .select("*")
    .single();
  if (error) return jsonError("Application failed", 500);
  return NextResponse.json({ application: data }, { status: 201 });
}

/** Organization members move an application along: in_review, accepted, rejected, completed. */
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
  const parsed = UpdateApplicationSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid application update");

  const admin = supabaseAdmin();
  const { data: opp } = await admin.from("opportunities").select("id, organization_id").eq("id", id).maybeSingle();
  if (!opp) return jsonError("Opportunity not found", 404);
  const { data: member } = await admin
    .from("organization_members")
    .select("id")
    .eq("organization_id", opp.organization_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!member && auth.profile.role !== "admin" && auth.profile.role !== "moderator") return jsonError("Forbidden", 403);

  const { data, error } = await admin
    .from("opportunity_applications")
    .update({ status: parsed.data.status, reviewed_at: new Date().toISOString() })
    .eq("opportunity_id", id)
    .eq("user_id", parsed.data.user_id)
    .select("*")
    .maybeSingle();
  if (error) return jsonError("Failed to update application", 500);
  if (!data) return jsonError("Application not found", 404);
  await audit(auth.user.id, "application_updated", "opportunity_application", data.id, { status: data.status });
  return NextResponse.json({ application: data });
}
