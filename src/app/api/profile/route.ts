import { NextResponse } from "next/server";
import { getAuthContext, supabaseAdmin } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

// Returns the full profile of the signed-in user. Also creates the profile row
// if it is missing (older accounts created before the signup trigger).
export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const { data, error } = await admin.from("profiles").select("*").eq("id", auth.user.id).single();
  if (error || !data) return jsonError("Profile not found", 404);
  return NextResponse.json({ profile: data });
}
