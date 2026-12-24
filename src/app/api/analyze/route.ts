import { NextResponse } from "next/server";
import { getAuthContext, rateLimit } from "@/lib/supabase/server";
import { AnalyzeRequestSchema, decodeImage, jsonError } from "@/lib/validation/schemas";
import { analyzeImage } from "@/lib/ai/openrouter";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const auth = await getAuthContext(req);
  if (!auth) return jsonError("Unauthorized", 401);

  if (!rateLimit(`analyze:${auth.user.id}`, 30, 60 * 60 * 1000)) {
    return jsonError("Rate limit reached. Try again later.", 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid request");
  if (!decodeImage(parsed.data.image)) return jsonError("Invalid image. Use PNG, JPEG or WebP under 4 MB.");

  try {
    const { analysis, fallback } = await analyzeImage(parsed.data.image, parsed.data.language, parsed.data.note);
    return NextResponse.json({ analysis, fallback });
  } catch (e) {
    console.error("analyze failed", e);
    return jsonError("AI analysis failed", 502);
  }
}
