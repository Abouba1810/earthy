import { NextResponse } from "next/server";
import { z } from "zod";
import { audit, rateLimit, supabaseAdmin } from "@/lib/supabase/server";
import { jsonError } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const RegisterSchema = z.object({
  display_name: z.string().trim().min(2).max(60),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,20}$/),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(72),
  language: z.enum(["fr", "en", "ar"]).default("fr"),
  is_minor: z.boolean().default(false),
  terms: z.literal(true),
});

// Create the account directly with a confirmed e-mail: no confirmation link,
// the user can log in right away.
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!rateLimit(`register:${ip}`, 10, 60 * 60 * 1000)) return jsonError("rate_limited", 429);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON");
  }
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) return jsonError("invalid_data", 400);
  const input = parsed.data;
  const email = input.email.toLowerCase();
  const username = input.username.toLowerCase();
  const admin = supabaseAdmin();

  const { data: existingName } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (existingName) return jsonError("username_taken", 409);

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      display_name: input.display_name.trim(),
      username,
      preferred_language: input.language,
      is_minor: input.is_minor,
    },
  });
  if (error || !created?.user) {
    const code = (error as { code?: string } | null)?.code ?? "";
    const msg = error?.message ?? "";
    if (code === "email_exists" || code === "user_already_exists" || /already|registered|exists/i.test(msg)) {
      return jsonError("email_taken", 409);
    }
    if (code === "weak_password") return jsonError("weak_password", 400);
    console.error("register failed", msg);
    return jsonError("register_failed", 500);
  }

  const userId = created.user.id;
  const { data: prof } = await admin.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (!prof) {
    await admin.from("profiles").insert({
      id: userId,
      username: `${username}_${userId.slice(0, 4)}`,
      display_name: input.display_name.trim(),
      preferred_language: input.language,
      is_minor: input.is_minor,
    });
  }
  await audit(userId, "user_registered", "profile", userId, { language: input.language });

  return NextResponse.json({ ok: true }, { status: 201 });
}
