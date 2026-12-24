import { NextResponse } from "next/server";
import { z } from "zod";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("verify_org"), organization_id: z.string().uuid(), decision: z.enum(["verified", "rejected"]) }),
  z.object({ action: z.literal("suspend_user"), user_id: z.string().uuid(), suspended: z.boolean() }),
  z.object({ action: z.literal("resolve_report"), report_id: z.string().uuid(), decision: z.enum(["resolved", "dismissed"]) }),
  z.object({ action: z.literal("revoke_certificate"), certificate_id: z.string().uuid() }),
]);

export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth || auth.profile.role !== "admin") return jsonError("Forbidden", 403);
  const admin = supabaseAdmin();
  const [profiles, orgs, reports, logs, certs, quests] = await Promise.all([
    admin.from("profiles").select("id, username, display_name, role, is_minor, is_suspended, created_at").order("created_at", { ascending: false }).limit(200),
    admin.from("organizations").select("*").order("created_at", { ascending: false }),
    admin.from("reports").select("*").order("created_at", { ascending: false }).limit(100),
    admin.from("audit_log").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("certificates").select("id, certificate_code, certificate_type, issued_at, revoked_at").order("issued_at", { ascending: false }).limit(100),
    admin.from("quests").select("id, title, status, points_reward, organization:organizations(name)").order("created_at", { ascending: false }).limit(100),
  ]);
  const { count: discoveries } = await admin.from("discoveries").select("id", { count: "exact", head: true });
  const { count: submissions } = await admin.from("quest_submissions").select("id", { count: "exact", head: true });
  return NextResponse.json({
    profiles: profiles.data ?? [],
    organizations: orgs.data ?? [],
    reports: reports.data ?? [],
    audit: logs.data ?? [],
    certificates: certs.data ?? [],
    quests: quests.data ?? [],
    stats: { users: profiles.data?.length ?? 0, discoveries: discoveries ?? 0, submissions: submissions ?? 0 },
  });
}

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth || auth.profile.role !== "admin") return jsonError("Forbidden", 403);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid action");
  const admin = supabaseAdmin();
  const a = parsed.data;

  if (a.action === "verify_org") {
    const { error } = await admin.from("organizations").update({ verification_status: a.decision }).eq("id", a.organization_id);
    if (error) return jsonError("Action failed", 500);
    await audit(auth.user.id, "organization_verification", "organization", a.organization_id, { decision: a.decision });
  } else if (a.action === "suspend_user") {
    if (a.user_id === auth.user.id) return jsonError("You cannot suspend yourself", 400);
    const { error } = await admin.from("profiles").update({ is_suspended: a.suspended }).eq("id", a.user_id);
    if (error) return jsonError("Action failed", 500);
    await audit(auth.user.id, a.suspended ? "user_suspended" : "user_reactivated", "profile", a.user_id);
  } else if (a.action === "resolve_report") {
    const { data: report } = await admin.from("reports").select("content_type, content_id").eq("id", a.report_id).maybeSingle();
    const { error } = await admin.from("reports").update({ status: a.decision }).eq("id", a.report_id);
    if (error) return jsonError("Action failed", 500);
    // A resolved report hides the reported discovery.
    if (a.decision === "resolved" && report?.content_type === "discovery") {
      await admin.from("discoveries").update({ archived: true }).eq("id", report.content_id);
    }
    await audit(auth.user.id, "report_" + a.decision, "report", a.report_id);
  } else if (a.action === "revoke_certificate") {
    const { error } = await admin.from("certificates").update({ revoked_at: new Date().toISOString() }).eq("id", a.certificate_id);
    if (error) return jsonError("Action failed", 500);
    await audit(auth.user.id, "certificate_revoked", "certificate", a.certificate_id);
  }
  return NextResponse.json({ ok: true });
}
