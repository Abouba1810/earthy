import { NextResponse } from "next/server";
import { getAuthContext, rateLimit, supabaseAdmin } from "@/lib/supabase/server";
import { CreateReportSchema, jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  if (!rateLimit(`report:${auth.user.id}`, 20, 60 * 60 * 1000)) return jsonError("Rate limit reached", 429);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = CreateReportSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid report");
  const admin = supabaseAdmin();
  const { error } = await admin.from("reports").insert({ ...parsed.data, reporter_id: auth.user.id });
  if (error) return jsonError("Report failed", 500);
  return NextResponse.json({ ok: true }, { status: 201 });
}
