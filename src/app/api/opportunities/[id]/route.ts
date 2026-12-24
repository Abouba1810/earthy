import { NextResponse } from "next/server";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { UpdateOpportunitySchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

/** Organization members can update a need (dates, places, text) or close/reopen it. */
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
  const parsed = UpdateOpportunitySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid opportunity data");
  const admin = supabaseAdmin();

  const { data: opp } = await admin.from("opportunities").select("id, organization_id, status").eq("id", id).maybeSingle();
  if (!opp) return jsonError("Opportunity not found", 404);
  const { data: member } = await admin
    .from("organization_members")
    .select("id")
    .eq("organization_id", opp.organization_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!member && auth.profile.role !== "admin" && auth.profile.role !== "moderator") return jsonError("Forbidden", 403);

  const patch = parsed.data;
  if (Object.keys(patch).length === 0) return jsonError("Nothing to update");
  const { data, error } = await admin.from("opportunities").update(patch).eq("id", id).select("*").single();
  if (error || !data) return jsonError("Failed to update opportunity", 500);
  await audit(auth.user.id, "opportunity_updated", "opportunity", id, { fields: Object.keys(patch), status: data.status });
  return NextResponse.json({ opportunity: data });
}
