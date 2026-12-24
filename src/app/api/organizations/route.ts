import { NextResponse } from "next/server";
import { audit, getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { CreateOrgSchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const { data: memberships, error } = await admin
    .from("organization_members")
    .select("role, organization:organizations(id, name, description, category, verification_status, created_at)")
    .eq("user_id", auth.user.id);
  if (error) return jsonError("Failed to load organizations", 500);
  const orgs = (memberships ?? []).map((m: { role: string; organization: unknown }) => ({ role: m.role, organization: m.organization }));
  return NextResponse.json({ memberships: orgs });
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
  const parsed = CreateOrgSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid organization data");
  const admin = supabaseAdmin();
  const { data: org, error } = await admin
    .from("organizations")
    .insert({ ...parsed.data, verification_status: "pending" })
    .select("*")
    .single();
  if (error || !org) return jsonError("Failed to create organization", 500);
  await admin.from("organization_members").insert({ organization_id: org.id, user_id: auth.user.id, role: "owner" });
  await audit(auth.user.id, "organization_created", "organization", org.id);
  return NextResponse.json({ organization: org }, { status: 201 });
}
