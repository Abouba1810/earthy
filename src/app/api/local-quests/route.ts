import { NextResponse } from "next/server";
import { getAuthContext, rateLimit } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";
import { getLocalQuests } from "@/lib/local-quests/generator";
import type { Language } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Local quests for the zone where the user is: named river/canal, park,
 * wood, beach and city come from free OpenStreetMap data. Generated once per
 * zone and language, then stored in the quests table.
 */
export async function GET(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);
  if (!rateLimit(`localq:${auth.user.id}`, 60, 60 * 60 * 1000)) return jsonError("Rate limit reached. Try again later.", 429);

  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  const rawLang = url.searchParams.get("lang");
  const lang: Language = rawLang === "en" || rawLang === "ar" ? rawLang : "fr";
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return jsonError("Invalid coordinates");
  }
  if (lat === 0 && lon === 0) return NextResponse.json({ quests: [] });

  try {
    const quests = await getLocalQuests(lat, lon, lang);
    return NextResponse.json({ quests });
  } catch (e) {
    console.error("local-quests failed", e);
    return jsonError("Local quests unavailable", 502);
  }
}
