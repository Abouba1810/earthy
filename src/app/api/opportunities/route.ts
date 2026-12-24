import { NextResponse } from "next/server";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { CreateOpportunitySchema, jsonError } from "@/lib/validation/schemas";
import { isEligibleFor } from "@/lib/permissions/roles";
import { buildImpactSummary } from "@/lib/impact/server";

export const runtime = "nodejs";

const PUBLIC_SELECT =
  "id, organization_id, title, description, type, requirements, minimum_level, deadline, capacity, apply_url, status, created_at, organization:organizations(id, name), applications:opportunity_applications(id, status)";

const ORG_SELECT =
  "id, organization_id, title, description, type, requirements, minimum_level, deadline, capacity, apply_url, status, created_at, organization:organizations(id, name), applications:opportunity_applications(id, user_id, status, submitted_at, profile:profiles!user_id(username, display_name))";

export async function GET(req: Request) {
  const admin = supabaseAdmin();
  const url = new URL(req.url);
  const scope = url.searchParams.get("scope");

  // Organization space: all opportunities of the caller's organizations, with applicants.
  if (scope === "org") {
    const auth = await getAuthContext(req);
    if (!auth) return jsonError("Unauthorized", 401);
    const { data: memberships } = await admin.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
    const orgIds = (memberships ?? []).map((m: { organization_id: string }) => m.organization_id);
    if (!orgIds.length) return NextResponse.json({ opportunities: [] });
    const { data, error } = await admin
      .from("opportunities")
      .select(ORG_SELECT)
      .in("organization_id", orgIds)
      .order("created_at", { ascending: false });
    if (error) return jsonError("Failed to load opportunities", 500);
    return NextResponse.json({ opportunities: data ?? [] });
  }

  // Public list: published and not expired.
  const now = Date.now();
  const { data, error } = await admin.from("opportunities").select(PUBLIC_SELECT).eq("status", "published").order("created_at", { ascending: false });
  if (error) return jsonError("Failed to load opportunities", 500);

  const auth = await getAuthContext(req);
  let apps: Record<string, string> = {};
  let level: string | null = null;
  if (auth) {
    const [{ data: appRows }, summary] = await Promise.all([
      admin.from("opportunity_applications").select("opportunity_id, status").eq("user_id", auth.user.id),
      buildImpactSummary(auth.user.id),
    ]);
    apps = Object.fromEntries((appRows ?? []).map((a: { opportunity_id: string; status: string }) => [a.opportunity_id, a.status]));
    level = summary.level;
  }

  const opportunities = ((data ?? []) as Record<string, unknown>[])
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
        application_status: apps[o.id as string] ?? null,
        eligible: level ? isEligibleFor(o.minimum_level as string, { level: level as "explorer" }) : false,
      };
    });
  return NextResponse.json({ opportunities });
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
  const parsed = CreateOpportunitySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid opportunity data");
  const input = parsed.data;
  const admin = supabaseAdmin();
  const { data: member } = await admin
    .from("organization_members")
    .select("id")
    .eq("organization_id", input.organization_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!member) return jsonError("Forbidden", 403);
  const { data, error } = await admin.from("opportunities").insert({ ...input, status: "published" }).select("*").single();
  if (error) return jsonError("Failed to create opportunity", 500);
  await audit(auth.user.id, "opportunity_created", "opportunity", data.id, { title: data.title });
  return NextResponse.json({ opportunity: data }, { status: 201 });
}
