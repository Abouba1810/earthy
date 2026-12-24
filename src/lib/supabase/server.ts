import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type AuthContext = { user: User; profile: { id: string; role: string; is_suspended: boolean } };

/** Validate the bearer token sent by the client and load the profile. */
/**
 * Return the profile of an auth user, creating it if missing. Older accounts
 * created before the signup trigger existed have no profile row; without this
 * every API route would answer 401.
 */
async function ensureProfile(admin: SupabaseClient, user: User): Promise<{ id: string; role: string; is_suspended: boolean } | null> {
  const { data: existing } = await admin
    .from("profiles")
    .select("id, role, is_suspended")
    .eq("id", user.id)
    .maybeSingle();
  if (existing) return existing;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = typeof meta.username === "string" && meta.username ? meta.username : (user.email ?? "").split("@")[0];
  let username = rawName.toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (username.length < 3) username = "explorer";
  username = username.slice(0, 20);
  const { data: taken } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (taken) username = `${username.slice(0, 15)}_${user.id.slice(0, 4)}`;
  const lang = meta.preferred_language === "en" || meta.preferred_language === "ar" ? meta.preferred_language : "fr";
  const { data: created, error } = await admin
    .from("profiles")
    .insert({
      id: user.id,
      username,
      display_name: typeof meta.display_name === "string" && meta.display_name ? meta.display_name : username,
      preferred_language: lang,
      is_minor: meta.is_minor === true,
    })
    .select("id, role, is_suspended")
    .single();
  if (error || !created) {
    // Another request may have created it at the same time.
    const { data: retry } = await admin.from("profiles").select("id, role, is_suspended").eq("id", user.id).maybeSingle();
    return retry ?? null;
  }
  return created;
}

export async function getAuthContext(req: Request): Promise<AuthContext | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  const profile = await ensureProfile(admin, data.user);
  if (!profile || profile.is_suspended) return null;
  return { user: data.user, profile };
}

export async function audit(actorId: string | null, action: string, targetType?: string, targetId?: string, details: Record<string, unknown> = {}) {
  const admin = supabaseAdmin();
  await admin.from("audit_log").insert({ actor_id: actorId, action, target_type: targetType ?? null, target_id: targetId ?? null, details });
}

/** Simple in-memory rate limiter per user and route. Best effort in serverless. */
const buckets = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}
