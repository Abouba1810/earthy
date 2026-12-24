import { z } from "zod";
import { NextResponse } from "next/server";

export const EarthyAnalysisSchema = z.object({
  title: z.string().min(1).max(120),
  category: z.enum(["nature", "heritage", "art", "place", "event", "other"]),
  description: z.string().min(1).max(600),
  funFact: z.string().min(1).max(600),
  tags: z.array(z.string().min(1).max(40)).max(8),
  confidence: z.number().min(0).max(1),
  uncertaintyNote: z.string().max(300).optional(),
  language: z.enum(["fr", "en", "ar"]),
});
export type AnalysisInput = z.infer<typeof EarthyAnalysisSchema>;

export const AnalyzeRequestSchema = z.object({
  image: z.string().max(8_000_000), // base64 data URL
  language: z.enum(["fr", "en", "ar"]).default("fr"),
  note: z.string().max(300).optional(),
});

export const CreateDiscoverySchema = z.object({
  client_id: z.string().max(80).optional(),
  copy_from: z.string().uuid().optional(),
  title: z.string().min(1).max(120),
  description: z.string().max(1000).default(""),
  fun_fact: z.string().max(1000).default(""),
  category: z.enum(["nature", "heritage", "art", "place", "event", "other"]).default("other"),
  image: z.string().max(8_000_000).optional(),
  tags: z.array(z.string().max(40)).max(10).default([]),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  share_location: z.boolean().default(false),
  public_location: z.string().max(120).optional(),
  analysis_status: z.enum(["pending", "done", "failed"]).default("done"),
  confidence: z.number().min(0).max(1).optional(),
  language: z.enum(["fr", "en", "ar"]).default("fr"),
});

export const UpdateDiscoverySchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  share_location: z.boolean().optional(),
  archived: z.boolean().optional(),
});

export const CreateQuestSchema = z.object({
  organization_id: z.string().uuid(),
  title: z.string().min(3).max(120),
  description: z.string().max(2000).default(""),
  instructions: z.string().max(3000).default(""),
  safety_notes: z.string().max(2000).default(""),
  category: z.enum(["nature", "culture", "education", "environment", "event", "community"]).default("environment"),
  location_description: z.string().max(200).default(""),
  points_reward: z.number().int().min(0).max(150).default(20),
  capacity: z.number().int().min(1).max(10000).nullable().optional(),
  skill_ids: z.array(z.string().uuid()).max(8).default([]),
  status: z.enum(["draft", "published"]).default("published"),
});

export const SubmitContributionSchema = z.object({
  client_id: z.string().max(80).optional(),
  quest_id: z.string().uuid(),
  description: z.string().max(2000).default(""),
  proof_image: z.string().max(8_000_000).optional(),
});

export const ReviewSubmissionSchema = z.object({
  decision: z.enum(["approved", "rejected", "needs_revision", "under_review"]),
  comment: z.string().max(1000).optional(),
});

export const CreateCertificateSchema = z.object({
  type: z.enum(["impact_record", "mission_certificate", "skills_record"]),
  submission_id: z.string().uuid().optional(),
});

export const CreateReportSchema = z.object({
  content_type: z.enum(["discovery", "quest", "organization"]),
  content_id: z.string().uuid(),
  reason: z.string().min(3).max(500),
});

export const CreateOrgSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(1000).default(""),
  category: z.string().max(40).default("community"),
});

export const CreateOpportunitySchema = z.object({
  organization_id: z.string().uuid(),
  title: z.string().min(3).max(120),
  description: z.string().max(2000).default(""),
  type: z.enum(["workshop", "training", "mentorship", "event", "program", "internship"]).default("workshop"),
  requirements: z.string().max(1000).default(""),
  minimum_level: z.enum(["explorer", "contributor", "changemaker", "impact_leader"]).default("explorer"),
  deadline: z.string().datetime().nullable().optional(),
  capacity: z.number().int().min(1).max(10000).nullable().optional(),
  apply_url: z.string().url().max(500).nullable().optional(),
});

export const UpdateOpportunitySchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().max(2000).optional(),
  type: z.enum(["workshop", "training", "mentorship", "event", "program", "internship"]).optional(),
  requirements: z.string().max(1000).optional(),
  minimum_level: z.enum(["explorer", "contributor", "changemaker", "impact_leader"]).optional(),
  deadline: z.string().datetime().nullable().optional(),
  capacity: z.number().int().min(1).max(10000).nullable().optional(),
  apply_url: z.string().url().max(500).nullable().optional(),
  status: z.enum(["draft", "published", "closed"]).optional(),
});

export const UpdateApplicationSchema = z.object({
  user_id: z.string().uuid(),
  status: z.enum(["in_review", "accepted", "rejected", "completed"]),
});

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Decode a data URL image, check MIME type and size. Returns null if invalid. */
export function decodeImage(dataUrl: string, maxBytes = 4_000_000): { buffer: Buffer; mime: string; ext: string } | null {
  const m = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!m) return null;
  const subtype = m[2];
  const mime = subtype === "png" ? "image/png" : subtype === "webp" ? "image/webp" : "image/jpeg";
  const ext = subtype === "png" ? "png" : subtype === "webp" ? "webp" : "jpg";
  const buffer = Buffer.from(m[3], "base64");
  if (buffer.length === 0 || buffer.length > maxBytes) return null;
  return { buffer, mime, ext };
}
