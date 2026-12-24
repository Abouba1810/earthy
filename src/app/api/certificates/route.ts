import { NextResponse } from "next/server";
import { audit, getAuthContext, rateLimit, supabaseAdmin } from "@/lib/supabase/server";
import { CreateCertificateSchema, jsonError } from "@/lib/validation/schemas";
import { buildImpactSummary } from "@/lib/impact/server";

export const runtime = "nodejs";

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `ETH-${new Date().getFullYear()}-${s}`;
}

export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const admin = supabaseAdmin();
  const { data, error } = await admin
    .from("certificates")
    .select("id, certificate_code, certificate_type, issued_at, revoked_at, organization_id, snapshot")
    .eq("user_id", auth.user.id)
    .order("issued_at", { ascending: false });
  if (error) return jsonError("Failed to load certificates", 500);
  return NextResponse.json({ certificates: data ?? [] });
}

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  if (!rateLimit(`cert:${auth.user.id}`, 20, 60 * 60 * 1000)) return jsonError("Rate limit reached", 429);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = CreateCertificateSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid certificate request");
  const { type, submission_id } = parsed.data;

  const admin = supabaseAdmin();
  const summary = await buildImpactSummary(auth.user.id);
  const { data: profile } = await admin.from("profiles").select("display_name, username").eq("id", auth.user.id).single();
  const meta = (auth.user.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof meta.display_name === "string" ? meta.display_name.trim() : "";
  // Always store the full name of the person on the certificate.
  const fullName = profile?.display_name?.trim() || metaName || profile?.username?.trim() || "";

  let organizationId: string | null = null;
  const snapshot: Record<string, unknown> = {
    display_name: fullName,
    username: profile?.username ?? "",
    issuer: "Earthy",
  };

  if (type === "mission_certificate") {
    if (!submission_id) return jsonError("submission_id is required for a mission certificate");
    const { data: sub } = await admin
      .from("quest_submissions")
      .select("id, user_id, status, quest:quests(title, organization:organizations(id, name))")
      .eq("id", submission_id)
      .maybeSingle();
    if (!sub || sub.user_id !== auth.user.id || sub.status !== "approved") {
      return jsonError("Only an approved contribution of your own can receive a mission certificate", 403);
    }
    const quest = (Array.isArray(sub.quest) ? sub.quest[0] : sub.quest) as unknown as { title: string; organization: { id: string; name: string } | null } | null;
    organizationId = quest?.organization?.id ?? null;
    snapshot.quest_title = quest?.title ?? "";
    snapshot.organization_name = quest?.organization?.name ?? null;
    snapshot.missions = [
      {
        quest_title: quest?.title ?? "",
        organization_name: quest?.organization?.name ?? "",
        validated_at: summary.contributions.find((c) => c.id === submission_id)?.validated_at ?? "",
        points: summary.contributions.find((c) => c.id === submission_id)?.points ?? 0,
      },
    ];
    snapshot.skills = summary.contributions.find((c) => c.id === submission_id)?.skills ?? [];
  } else {
    snapshot.missions = summary.contributions.map((c) => ({
      quest_title: c.quest_title,
      organization_name: c.organization_name,
      validated_at: c.validated_at,
      points: c.points,
    }));
    snapshot.skills = summary.skills.map((s) => s.name);
  }

  const { data: cert, error } = await admin
    .from("certificates")
    .insert({
      certificate_code: makeCode(),
      user_id: auth.user.id,
      organization_id: organizationId,
      certificate_type: type,
      snapshot,
    })
    .select("*")
    .single();
  if (error || !cert) return jsonError("Certificate generation failed", 500);

  await audit(auth.user.id, "certificate_issued", "certificate", cert.id, { type, code: cert.certificate_code });
  return NextResponse.json({ certificate: cert }, { status: 201 });
}
