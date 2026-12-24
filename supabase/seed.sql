-- Earthy demo seed. Run after schema.sql.
-- Creates a verified demo organization, skills, quests and opportunities.

insert into public.skills (id, name, name_en, name_ar, description, category) values
  ('11111111-1111-4111-8111-111111111111', 'Travail d''équipe', 'Teamwork', 'العمل الجماعي', 'Collaborer avec d''autres personnes', 'social'),
  ('22222222-2222-4222-8222-222222222222', 'Sensibilisation environnementale', 'Environmental awareness', 'الوعي البيئي', 'Comprendre et transmettre les enjeux écologiques', 'environment'),
  ('33333333-3333-4333-8333-333333333333', 'Recherche documentaire', 'Documentary research', 'البحث الوثائقي', 'Rechercher et vérifier des informations', 'research'),
  ('44444444-4444-4444-8444-444444444444', 'Communication', 'Communication', 'التواصل', 'Présenter et partager des informations', 'social'),
  ('55555555-5555-4555-8555-555555555555', 'Organisation', 'Organization', 'التنظيم', 'Planifier et gérer une activité', 'management'),
  ('66666666-6666-4666-8666-666666666666', 'Contribution citoyenne', 'Citizenship', 'المساهمة المدنية', 'Agir pour sa communauté', 'citizenship')
on conflict (id) do nothing;

insert into public.organizations (id, name, description, category, verification_status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Association Green Horizon', 'Association locale de protection de la nature et de valorisation du patrimoine.', 'environment', 'verified'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Collège Jean Moulin', 'Établissement scolaire partenaire des projets citoyens.', 'education', 'verified')
on conflict (id) do nothing;

insert into public.quests (id, organization_id, title, description, instructions, safety_notes, category, location_description, latitude, longitude, start_at, end_at, points_reward, status, min_age) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Nettoyage du parc des Rives',
   'Participez au ramassage des déchets dans le parc et documentez votre action.',
   '1. Rejoignez le point de rendez-vous. 2. Ramassez les déchets avec les gants fournis. 3. Prenez une photo de votre collecte. 4. Rédigez quelques lignes sur votre action.',
   'Gants obligatoires. Ne ramassez pas d''objets coupants ou dangereux. Les mineurs doivent être accompagnés.',
   'environment', 'Parc des Rives, entrée principale', 48.8566, 2.3522, now() - interval '2 days', now() + interval '30 days', 50, 'published', 13),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Inventaire des arbres du quartier',
   'Photographiez et documentez les arbres remarquables autour de chez vous.',
   '1. Choisissez un arbre. 2. Photographiez-le. 3. Décrivez son emplacement et son état.',
   'Restez sur les trottoirs et respectez la propriété privée.',
   'nature', 'Quartier centre-ville', 48.8566, 2.3522, now() - interval '1 day', now() + interval '45 days', 20, 'published', 13),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Reportage sur la journée portes ouvertes',
   'Couvrez l''événement de l''établissement avec des photos et un court résumé.',
   '1. Assistez à l''événement. 2. Prenez au moins une photo. 3. Écrivez un résumé.',
   'Demandez l''autorisation avant de photographier des personnes.',
   'education', 'Collège Jean Moulin', 48.86, 2.35, now() + interval '5 days', now() + interval '40 days', 100, 'published', 13)
on conflict (id) do nothing;

insert into public.quest_skills (quest_id, skill_id) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '11111111-1111-4111-8111-111111111111'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '22222222-2222-4222-8222-222222222222'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '66666666-6666-4666-8666-666666666666'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '33333333-3333-4333-8333-333333333333'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '22222222-2222-4222-8222-222222222222'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '44444444-4444-4444-8444-444444444444'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '55555555-5555-4555-8555-555555555555')
on conflict do nothing;

insert into public.opportunities (id, organization_id, title, description, type, requirements, minimum_level, deadline, capacity, status) values
  ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Atelier biodiversité du jardin', 'Apprenez à identifier les espèces locales et à créer un refuge pour insectes.', 'workshop',
   'Aucune expérience requise. Ouvert aux 13-18 ans.', 'explorer', now() + interval '20 days', 20, 'published'),
  ('12345678-1234-4123-8123-123456789012', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Mentorat projet écologique', 'Un accompagnement de 3 mois pour développer votre propre projet local.', 'mentorship',
   'Avoir complété au moins une mission validée.', 'contributor', now() + interval '30 days', 10, 'published')
on conflict (id) do nothing;
