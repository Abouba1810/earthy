export type Language = "fr" | "en" | "ar";

export type DiscoveryCategory = "nature" | "heritage" | "art" | "place" | "event" | "other";

export type Rarity = "common" | "rare" | "epic" | "legendary";

export type EarthyAnalysis = {
  title: string;
  category: DiscoveryCategory;
  description: string;
  funFact: string;
  tags: string[];
  confidence: number;
  uncertaintyNote?: string;
  language: Language;
};

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  preferred_language: Language;
  role: "explorer" | "moderator" | "admin";
  is_minor: boolean;
  is_suspended: boolean;
  public_profile: boolean;
  created_at: string;
};

export type Discovery = {
  id: string;
  client_id?: string | null;
  user_id?: string;
  title: string;
  description: string;
  fun_fact: string;
  category: DiscoveryCategory;
  image_url: string | null;
  tags: string[];
  public_location?: string | null;
  share_location?: boolean;
  rarity: Rarity;
  analysis_status: "pending" | "done" | "failed";
  archived?: boolean;
  confidence?: number | null;
  language?: Language;
  created_at: string;
};

export type Quest = {
  id: string;
  organization_id: string;
  title: string;
  description: string;
  instructions: string;
  safety_notes: string;
  category: string;
  location_description: string;
  latitude: number | null;
  longitude: number | null;
  start_at: string | null;
  end_at: string | null;
  points_reward: number;
  capacity: number | null;
  status: "draft" | "published" | "suspended" | "completed";
  created_at: string;
  organization?: { id: string; name: string; verification_status: string } | null;
  skills?: { id: string; name: string; name_en?: string | null; name_ar?: string | null }[];
  participants?: number;
};

export type SubmissionStatus = "submitted" | "under_review" | "approved" | "rejected" | "needs_revision";

export type Submission = {
  id: string;
  quest_id: string;
  user_id: string;
  proof_image_url: string | null;
  description: string;
  status: SubmissionStatus;
  review_comment: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  quest?: { id: string; title: string; points_reward: number; organization_id: string } | null;
  profile?: { username: string; display_name: string } | null;
};

export type ImpactSummary = {
  points: number;
  level: "explorer" | "contributor" | "changemaker" | "impact_leader";
  nextLevelAt: number | null;
  validatedMissions: number;
  organizationsCount: number;
  domains: string[];
  skills: { id: string; name: string; name_en?: string | null; name_ar?: string | null; validated_at: string; organization_id: string | null; submission_id: string }[];
  contributions: {
    id: string;
    quest_title: string;
    organization_name: string;
    points: number;
    validated_at: string;
    skills: string[];
  }[];
  transactions: { id: string; points: number; transaction_type: string; created_at: string; note?: string | null }[];
  discoveries: number;
};

export type Opportunity = {
  id: string;
  organization_id: string;
  title: string;
  description: string;
  type: string;
  requirements: string;
  minimum_level: "explorer" | "contributor" | "changemaker" | "impact_leader";
  deadline: string | null;
  capacity: number | null;
  apply_url: string | null;
  status: string;
  created_at: string;
  organization?: { id: string; name: string } | null;
  application_status?: string | null;
  eligible?: boolean;
  applicants?: number;
  full?: boolean;
  applications?: { id: string; user_id: string; status: string; submitted_at: string; profile?: { username: string; display_name: string } | null }[];
};

export type Certificate = {
  id: string;
  certificate_code: string;
  certificate_type: "impact_record" | "mission_certificate" | "skills_record";
  issued_at: string;
  revoked_at: string | null;
  organization_id: string | null;
  snapshot: Record<string, unknown>;
};
