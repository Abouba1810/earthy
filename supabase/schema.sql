-- Earthy database schema
-- Run this file in the Supabase SQL Editor (project qapiwwffghxfcagptbof).
-- Order matters: tables are created first, then helper functions, then
-- triggers and Row Level Security policies.
-- All tables have RLS. Sensitive writes (points, reviews, certificates)
-- happen only through the server API with the service role.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  preferred_language text not null default 'fr' check (preferred_language in ('fr','en','ar')),
  role text not null default 'explorer' check (role in ('explorer','moderator','admin')),
  is_minor boolean not null default false,
  is_suspended boolean not null default false,
  public_profile boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  logo_url text,
  category text not null default 'community',
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','manager')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table if not exists public.discoveries (
  id uuid primary key default gen_random_uuid(),
  client_id text unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  fun_fact text not null default '',
  category text not null default 'other' check (category in ('nature','heritage','art','place','event','other')),
  image_url text,
  tags text[] not null default '{}',
  latitude_private double precision,
  longitude_private double precision,
  public_location text,
  share_location boolean not null default false,
  rarity text not null default 'common' check (rarity in ('common','rare','epic','legendary')),
  analysis_status text not null default 'pending' check (analysis_status in ('pending','done','failed')),
  archived boolean not null default false,
  confidence real,
  language text not null default 'fr',
  created_at timestamptz not null default now()
);
create index if not exists discoveries_user_idx on public.discoveries(user_id);

create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text not null default '',
  instructions text not null default '',
  safety_notes text not null default '',
  category text not null default 'environment',
  location_description text not null default '',
  latitude double precision,
  longitude double precision,
  start_at timestamptz,
  end_at timestamptz,
  points_reward integer not null default 20 check (points_reward between 0 and 150),
  capacity integer,
  status text not null default 'draft' check (status in ('draft','published','suspended','completed')),
  min_age integer not null default 13,
  created_at timestamptz not null default now()
);

create table if not exists public.quest_participants (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (quest_id, user_id)
);

create table if not exists public.quest_submissions (
  id uuid primary key default gen_random_uuid(),
  client_id text unique,
  quest_id uuid not null references public.quests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  proof_image_url text,
  description text not null default '',
  status text not null default 'submitted' check (status in ('submitted','under_review','approved','rejected','needs_revision')),
  reviewer_id uuid references public.profiles(id),
  review_comment text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_en text,
  name_ar text,
  description text not null default '',
  category text not null default 'general'
);

create table if not exists public.quest_skills (
  quest_id uuid not null references public.quests(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  primary key (quest_id, skill_id)
);

create table if not exists public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  quest_submission_id uuid not null references public.quest_submissions(id) on delete cascade,
  organization_id uuid references public.organizations(id),
  validated_at timestamptz not null default now()
);

create table if not exists public.impact_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_submission_id uuid references public.quest_submissions(id) on delete set null,
  points integer not null,
  transaction_type text not null check (transaction_type in ('quest_reward','correction','bonus')),
  note text,
  created_at timestamptz not null default now()
);
-- One reward per submission, ever.
create unique index if not exists impact_reward_once
  on public.impact_transactions(quest_submission_id)
  where transaction_type = 'quest_reward';

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text not null default '',
  type text not null default 'workshop',
  requirements text not null default '',
  minimum_level text not null default 'explorer' check (minimum_level in ('explorer','contributor','changemaker','impact_leader')),
  deadline timestamptz,
  capacity integer,
  apply_url text,
  status text not null default 'published' check (status in ('draft','published','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.opportunity_applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'applied' check (status in ('eligible','applied','in_review','accepted','rejected','completed')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (opportunity_id, user_id)
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text unique not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id),
  certificate_type text not null check (certificate_type in ('impact_record','mission_certificate','skills_record')),
  snapshot jsonb not null default '{}'::jsonb,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  content_type text not null check (content_type in ('discovery','quest','organization')),
  content_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helper functions
-- Created after the tables so their bodies can reference public.profiles.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not is_suspended);
$$;

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('moderator','admin') and not is_suspended);
$$;

create or replace function public.is_org_member(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organization_members where organization_id = org and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- triggers
-- Create a profile when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base_username text;
begin
  base_username := coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1), 'explorer');
  base_username := regexp_replace(lower(base_username), '[^a-z0-9_]', '', 'g');
  if length(base_username) < 3 then base_username := 'explorer' || substr(new.id::text, 1, 6); end if;
  if exists (select 1 from public.profiles where username = base_username) then
    base_username := base_username || substr(new.id::text, 1, 4);
  end if;
  insert into public.profiles (id, username, display_name, preferred_language, is_minor)
  values (
    new.id,
    base_username,
    coalesce(new.raw_user_meta_data->>'display_name', base_username),
    coalesce(new.raw_user_meta_data->>'preferred_language', 'fr'),
    coalesce((new.raw_user_meta_data->>'is_minor')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block reward hijacking: no client insert, ever, on impact_transactions (also covered by RLS).
create or replace function public.deny_client_impact_write()
returns trigger language plpgsql as $$
begin
  if current_setting('request.jwt.claim.role', true) in ('anon','authenticated') then
    raise exception 'impact transactions are server-only';
  end if;
  return new;
end;
$$;
drop trigger if exists impact_no_client_write on public.impact_transactions;
create trigger impact_no_client_write before insert or update or delete on public.impact_transactions
  for each row execute function public.deny_client_impact_write();

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.discoveries enable row level security;
alter table public.quests enable row level security;
alter table public.quest_participants enable row level security;
alter table public.quest_submissions enable row level security;
alter table public.skills enable row level security;
alter table public.quest_skills enable row level security;
alter table public.user_skills enable row level security;
alter table public.impact_transactions enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_applications enable row level security;
alter table public.certificates enable row level security;
alter table public.reports enable row level security;
alter table public.audit_log enable row level security;

-- Policies are dropped first so the script can be re-run safely.
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists org_select_all on public.organizations;
drop policy if exists org_admin_write on public.organizations;
drop policy if exists org_members_select on public.organization_members;
drop policy if exists org_members_admin on public.organization_members;
drop policy if exists discoveries_owner_all on public.discoveries;
drop policy if exists quests_select_published on public.quests;
drop policy if exists quests_org_write on public.quests;
drop policy if exists participants_own on public.quest_participants;
drop policy if exists submissions_select on public.quest_submissions;
drop policy if exists submissions_insert_own on public.quest_submissions;
drop policy if exists skills_select_all on public.skills;
drop policy if exists quest_skills_select_all on public.quest_skills;
drop policy if exists user_skills_select on public.user_skills;
drop policy if exists impact_select_own on public.impact_transactions;
drop policy if exists opportunities_select_published on public.opportunities;
drop policy if exists opportunities_org_write on public.opportunities;
drop policy if exists applications_select_own on public.opportunity_applications;
drop policy if exists applications_insert_own on public.opportunity_applications;
drop policy if exists certificates_select_own on public.certificates;
drop policy if exists reports_insert_own on public.reports;
drop policy if exists reports_select_reviewer on public.reports;
drop policy if exists reports_admin_update on public.reports;
drop policy if exists audit_admin_read on public.audit_log;
drop policy if exists earthy_public_read on storage.objects;

-- profiles: own row only; never change role / is_suspended / is_minor from client.
create policy profiles_select_own on public.profiles for select using (id = auth.uid() or public.is_moderator());
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (username, display_name, avatar_url, preferred_language, public_profile) on public.profiles to authenticated;

-- organizations: public read, admin write.
create policy org_select_all on public.organizations for select using (true);
create policy org_admin_write on public.organizations for all using (public.is_admin()) with check (public.is_admin());

create policy org_members_select on public.organization_members for select using (user_id = auth.uid() or public.is_moderator());
create policy org_members_admin on public.organization_members for all using (public.is_admin()) with check (public.is_admin());

-- discoveries: private by default; owner and moderators only. Public reads go through the API
-- which exposes only safe fields (no private coordinates).
create policy discoveries_owner_all on public.discoveries for all
  using (user_id = auth.uid() or public.is_moderator()) with check (user_id = auth.uid());

-- quests: published quests are readable by everyone.
create policy quests_select_published on public.quests for select using (status = 'published' or public.is_org_member(organization_id) or public.is_moderator());
create policy quests_org_write on public.quests for all using (public.is_org_member(organization_id) or public.is_admin()) with check (public.is_org_member(organization_id) or public.is_admin());

create policy participants_own on public.quest_participants for select using (user_id = auth.uid() or public.is_moderator() or exists (select 1 from public.quests q where q.id = quest_id and public.is_org_member(q.organization_id)));

-- submissions: own rows, or rows of quests of organizations the user belongs to.
create policy submissions_select on public.quest_submissions for select using (
  user_id = auth.uid() or public.is_moderator() or
  exists (select 1 from public.quests q where q.id = quest_id and public.is_org_member(q.organization_id))
);
create policy submissions_insert_own on public.quest_submissions for insert with check (user_id = auth.uid() and status = 'submitted');

create policy skills_select_all on public.skills for select using (true);
create policy quest_skills_select_all on public.quest_skills for select using (true);
create policy user_skills_select on public.user_skills for select using (user_id = auth.uid() or public.is_moderator());

-- impact transactions: read own, never write from client.
create policy impact_select_own on public.impact_transactions for select using (user_id = auth.uid() or public.is_moderator());
revoke insert, update, delete on public.impact_transactions from anon, authenticated;

create policy opportunities_select_published on public.opportunities for select using (status = 'published' or public.is_org_member(organization_id) or public.is_moderator());
create policy opportunities_org_write on public.opportunities for all using (public.is_org_member(organization_id) or public.is_admin()) with check (public.is_org_member(organization_id) or public.is_admin());

create policy applications_select_own on public.opportunity_applications for select using (
  user_id = auth.uid() or exists (select 1 from public.opportunities o where o.id = opportunity_id and public.is_org_member(o.organization_id))
);
create policy applications_insert_own on public.opportunity_applications for insert with check (user_id = auth.uid());

-- certificates: public verification needs only safe fields. Clients read none directly; the API serves them.
create policy certificates_select_own on public.certificates for select using (user_id = auth.uid() or public.is_moderator());

create policy reports_insert_own on public.reports for insert with check (reporter_id = auth.uid());
create policy reports_select_reviewer on public.reports for select using (public.is_moderator() or reporter_id = auth.uid());
create policy reports_admin_update on public.reports for update using (public.is_moderator());

create policy audit_admin_read on public.audit_log for select using (public.is_admin());
revoke insert, update, delete on public.audit_log from anon, authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('earthy', 'earthy', true)
  on conflict (id) do nothing;
-- Uploads are done by the server API with the service role.
create policy earthy_public_read on storage.objects for select using (bucket_id = 'earthy');
