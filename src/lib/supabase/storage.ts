import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { decodeImage } from "@/lib/validation/schemas";

/** Upload a base64 data URL to the public 'earthy' bucket and return its public URL. */
export async function uploadImage(dataUrl: string, folder: string): Promise<{ url: string } | { error: string }> {
  const decoded = decodeImage(dataUrl);
  if (!decoded) return { error: "Invalid image. Use PNG, JPEG or WebP under 4 MB." };
  const admin = supabaseAdmin();
  const path = `${folder}/${crypto.randomUUID()}.${decoded.ext}`;
  const { error } = await admin.storage.from("earthy").upload(path, decoded.buffer, {
    contentType: decoded.mime,
    upsert: false,
  });
  if (error) return { error: error.message };
  const { data } = admin.storage.from("earthy").getPublicUrl(path);
  return { url: data.publicUrl };
}
