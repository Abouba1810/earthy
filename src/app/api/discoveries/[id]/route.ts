import { NextResponse } from "next/server";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { UpdateDiscoverySchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const admin = supabaseAdmin();
  const { data } = await admin
    .from("discoveries")
    .select("id, title, description, fun_fact, category, image_url, tags, public_location, rarity, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return jsonError("Not found", 404);
  return NextResponse.json({ discovery: data });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = UpdateDiscoverySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid data");
  const admin = supabaseAdmin();
  const { data: existing } = await admin.from("discoveries").select("user_id").eq("id", id).maybeSingle();
  if (!existing) return jsonError("Not found", 404);
  if (existing.user_id !== auth.user.id) return jsonError("Forbidden", 403);
  const { data, error } = await admin.from("discoveries").update(parsed.data).eq("id", id).eq("user_id", auth.user.id).select("*").single();
  if (error) return jsonError("Update failed", 500);
  return NextResponse.json({ discovery: data });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const { data: existing } = await admin.from("discoveries").select("user_id").eq("id", id).maybeSingle();
  if (!existing) return jsonError("Not found", 404);
  if (existing.user_id !== auth.user.id) return jsonError("Forbidden", 403);
  const { error } = await admin.from("discoveries").delete().eq("id", id).eq("user_id", auth.user.id);
  if (error) return jsonError("Delete failed", 500);
  return NextResponse.json({ ok: true });
}
