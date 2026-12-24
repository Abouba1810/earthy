import { NextResponse } from "next/server";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { buildImpactSummary } from "@/lib/impact/server";
import { isEligibleFor } from "@/lib/permissions/roles";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

/**
 * Single request for the Impact page: summary, own submissions, certificates
 * and opportunities. One auth check and one round of parallel queries keeps
 * the page fast.
 */
export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const userId = auth.user.id;
  const now = Date.now();

  const [summary, subsRes, certsRes, oppsRes, appsRes, profileRes] = await Promise.all([
    buildImpactSummary(userId),
    admin
      .from("quest_submissions")
      .select("*, quest:quests(id, title, points_reward, organization_id)")
      .eq("user_id", userId)
      .order("submitted_at", { ascending: false }),
    admin
      .from("certificates")
      .select("id, certificate_code, certificate_type, issued_at, revoked_at, organization_id, snapshot")
      .eq("user_id", userId)
      .order("issued_at", { ascending: false }),
    admin
      .from("opportunities")
      .select(
        "id, organization_id, title, description, type, requirements, minimum_level, deadline, capacity, apply_url, status, created_at, organization:organizations(id, name), applications:opportunity_applications(id, status)"
      )
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    admin.from("opportunity_applications").select("opportunity_id, status").eq("user_id", userId),
    admin.from("profiles").select("display_name, username").eq("id", userId).maybeSingle(),
  ]);

  if (subsRes.error) return jsonError("Failed to load submissions", 500);
  if (certsRes.error) return jsonError("Failed to load certificates", 500);
  if (oppsRes.error) return jsonError("Failed to load opportunities", 500);

  const myApps = Object.fromEntries(
    ((appsRes.data ?? []) as { opportunity_id: string; status: string }[]).map((a) => [a.opportunity_id, a.status])
  );

  const opportunities = ((oppsRes.data ?? []) as Record<string, unknown>[])
    .filter((o) => !o.deadline || new Date(o.deadline as string).getTime() >= now)
    .map((o) => {
      const applications = (o.applications as { id: string; status: string }[] | null) ?? [];
      const active = applications.filter((a) => a.status !== "rejected").length;
      const capacity = typeof o.capacity === "number" ? o.capacity : null;
      const { applications: _apps, ...rest } = o;
      void _apps;
      return {
        ...rest,
        applicants: active,
        full: capacity !== null && active >= capacity,
        application_status: myApps[o.id as string] ?? null,
        eligible: isEligibleFor(o.minimum_level as string, summary),
      };
    });

  // Old certificates may have no name saved: fill it with the full name of the profile.
  const profile = profileRes.data as { display_name: string | null; username: string | null } | null;
  const fullName = profile?.display_name?.trim() || profile?.username?.trim() || "";
  const certificates = ((certsRes.data ?? []) as { snapshot: Record<string, unknown> | null }[]).map((c) => {
    const snap = c.snapshot ?? {};
    const hasName = typeof snap.display_name === "string" && snap.display_name.trim().length > 0;
    if (hasName || !fullName) return c;
    return { ...c, snapshot: { ...snap, display_name: fullName, username: snap.username ?? profile?.username ?? "" } };
  });

  return NextResponse.json({
    impact: summary,
    submissions: subsRes.data ?? [],
    certificates,
    opportunities,
  });
}
