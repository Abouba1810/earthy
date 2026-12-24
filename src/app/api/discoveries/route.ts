import { NextResponse } from "next/server";
import { getAuthContext, rateLimit, supabaseAdmin } from "@/lib/supabase/server";
import { CreateDiscoverySchema, jsonError } from "@/lib/validation/schemas";
import { uploadImage } from "@/lib/supabase/storage";
import { computeRarity } from "@/lib/permissions/roles";

export const runtime = "nodejs";

const PUBLIC_FIELDS_KEEP = "id, title, description, fun_fact, category, image_url, tags, public_location, rarity, created_at";
void PUBLIC_FIELDS_KEEP;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const admin = supabaseAdmin();

  // Public map feed: never includes private coordinates. Only an approximate
  // position is returned, and only when the author allowed location sharing.
  if (url.searchParams.get("public") === "1") {
    const { data, error } = await admin
      .from("discoveries")
      .select("id, title, description, fun_fact, category, image_url, tags, public_location, rarity, created_at, share_location, latitude_private, longitude_private")
      .eq("archived", false)
      .eq("analysis_status", "done")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) return jsonError("Failed to load discoveries", 500);
    const discoveries = (data ?? []).map((d: Record<string, unknown>) => {
      const { latitude_private, longitude_private, share_location, ...safe } = d;
      return {
        ...safe,
        lat: share_location && typeof latitude_private === "number" ? Math.round((latitude_private as number) * 100) / 100 : null,
        lon: share_location && typeof longitude_private === "number" ? Math.round((longitude_private as number) * 100) / 100 : null,
      };
    });
    return NextResponse.json({ discoveries });
  }

  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  const { data, error } = await admin
    .from("discoveries")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });
  if (error) return jsonError("Failed to load discoveries", 500);
  return NextResponse.json({ discoveries: data ?? [] });
}

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  if (!rateLimit(`discovery:${auth.user.id}`, 120, 60 * 60 * 1000)) return jsonError("Rate limit reached", 429);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = CreateDiscoverySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid discovery data");
  const input = parsed.data;
  const admin = supabaseAdmin();

  // Idempotent sync: a repeated client_id returns the existing row.
  if (input.client_id) {
    const { data: existing } = await admin
      .from("discoveries")
      .select("*")
      .eq("client_id", input.client_id)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (existing) return NextResponse.json({ discovery: existing, duplicate: true });
  }

  // Copy a public discovery into the user's journal (no private data copied).
  if (input.copy_from) {
    const copyId = `copy-${input.copy_from}`;
    const { data: existingCopy } = await admin
      .from("discoveries")
      .select("*")
      .eq("client_id", copyId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (existingCopy) return NextResponse.json({ discovery: existingCopy, duplicate: true });
    const { data: src } = await admin
      .from("discoveries")
      .select("title, description, fun_fact, category, image_url, tags, rarity, language, confidence")
      .eq("id", input.copy_from)
      .maybeSingle();
    if (!src) return jsonError("Discovery not found", 404);
    const { data: copy, error: copyErr } = await admin
      .from("discoveries")
      .insert({
        client_id: copyId,
        user_id: auth.user.id,
        title: src.title,
        description: src.description,
        fun_fact: src.fun_fact,
        category: src.category,
        image_url: src.image_url,
        tags: src.tags ?? [],
        rarity: "common",
        analysis_status: "done",
        language: src.language ?? "fr",
      })
      .select("*")
      .single();
    if (copyErr || !copy) return jsonError("Failed to add discovery", 500);
    return NextResponse.json({ discovery: copy }, { status: 201 });
  }

  let imageUrl: string | null = null;
  if (input.image) {
    const up = await uploadImage(input.image, `discoveries/${auth.user.id}`);
    if ("error" in up) return jsonError(up.error);
    imageUrl = up.url;
  }

  const { count } = await admin
    .from("discoveries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id);

  const rarity = computeRarity({
    category: input.category,
    confidence: input.confidence ?? 0,
    approvedCommunity: false,
    hasSpecialTag: input.tags.some((t) => /event|festival|patrimoine|monument/i.test(t)),
    collectionSize: count ?? 0,
  });

  const { data, error } = await admin
    .from("discoveries")
    .insert({
      client_id: input.client_id ?? null,
      user_id: auth.user.id,
      title: input.title,
      description: input.description,
      fun_fact: input.fun_fact,
      category: input.category,
      image_url: imageUrl,
      tags: input.tags,
      latitude_private: input.latitude ?? null,
      longitude_private: input.longitude ?? null,
      public_location: input.public_location ?? null,
      share_location: input.share_location,
      rarity,
      analysis_status: input.analysis_status,
      confidence: input.confidence ?? null,
      language: input.language,
    })
    .select("*")
    .single();

  if (error) return jsonError("Failed to save discovery", 500);
  return NextResponse.json({ discovery: data }, { status: 201 });
}
