import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const admin = supabaseAdmin();
  const { data } = await admin.from("skills").select("id, name, name_en, name_ar, category").order("name");
  return NextResponse.json({ skills: data ?? [] });
}
