import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Public verification: only non-personal fields are returned.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).trim().toUpperCase();
  if (!/^ETH-\d{4}-[A-Z0-9]{6}$/.test(clean)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const admin = supabaseAdmin();
  const { data } = await admin
    .from("certificates")
    .select("certificate_code, certificate_type, issued_at, revoked_at, organization:organizations(name)")
    .eq("certificate_code", clean)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const org = (Array.isArray(data.organization) ? data.organization[0] : data.organization) as { name: string } | null;
  return NextResponse.json({
    certificate: {
      code: data.certificate_code,
      type: data.certificate_type,
      issued_at: data.issued_at,
      status: data.revoked_at ? "revoked" : "valid",
      organization_name: org?.name ?? null,
    },
  });
}
