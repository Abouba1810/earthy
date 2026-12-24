# Earthy — MVP

See closer. Act locally. Grow further.

Plateforme d'exploration du monde réel : carte (plan OpenStreetMap + satellite Esri), capture photo + analyse IA (OpenRouter), cartes de découverte, quêtes communautaires, validation par les organisations, Impact Passport et relevés PDF vérifiables.

## 1. Installation

```bash
npm install
```

Le fichier `.env.local` est déjà configuré avec le projet Supabase **Earthy** (`qapiwwffghxfcagptbof`).

L'analyse IA passe par OpenRouter avec des modèles gratuits qui acceptent les images. Ajoute la clé dans `.env.local` (et dans les variables d'environnement Vercel) :

```env
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=google/gemma-4-31b-it:free
```

`OPENROUTER_MODEL` est facultatif. Si le modèle choisi est indisponible, l'application essaie les autres modèles gratuits de la liste. Sans résultat, `/api/analyze` retourne une analyse de secours à faible confiance (libellée comme incertaine) pour que le parcours reste démontrable.

## 2. Base de données Supabase

Dans le **SQL Editor** du projet `qapiwwffghxfcagptbof`, exécute dans l'ordre :

1. `supabase/schema.sql` — tables, RLS, triggers, bucket Storage `earthy`.
2. `supabase/seed.sql` — compétences, organisations de démonstration, quêtes et opportunités.

Pour donner le rôle administrateur à un compte (après inscription) :

```sql
update public.profiles set role = 'admin' where username = 'ton_pseudo';
```

Un administrateur peut vérifier les organisations, traiter les signalements, suspendre un compte et révoquer un certificat depuis `/admin`.

## 3. Lancer

```bash
npm run dev
```

Ouvrir http://127.0.0.1:3000.

## 4. Parcours de démonstration

1. **Créer un compte** (`/register`) puis choisir la langue (FR / EN / AR).
2. **Explore** (`/explore`) : carte Leaflet (plan OpenStreetMap ou satellite Esri), filtres, position facultative, bouton central de capture. Quand la position est connue, des quêtes locales sont générées pour la zone (cours d'eau, parc, bois, plage et ville les plus proches via OpenStreetMap, sans clé) sous l'organisation « Earthy Local ». Elles sont créées une fois par zone et par langue, puis réutilisées. Les soumissions correspondantes arrivent dans la file de validation des admins et modérateurs.
3. **Capturer** : photo ou import → analyse IA → carte Earthy (recto/verso) → enregistrée dans le journal.
4. **Journal** (`/journal`) : grille/chronologie, recherche, filtres, retournement de carte, archivage, suppression, synchronisation hors-ligne.
5. **Quête** : ouvrir une quête, « Participer », envoyer une preuve.
6. **Organisation** (`/organizations/dashboard`) : créer une organisation, publier une quête, valider ou refuser une soumission.
   Un admin ou modérateur peut aussi valider les soumissions depuis son compte.
7. **Impact Passport** (`/impact`) : points, niveau, compétences, contributions, génération du PDF (Impact Record / Mission Certificate / Skills Record).
8. **Vérification** : `/verify/ETH-AAAA-XXXXXX` ou `/verify` (code) — n'affiche que des informations non personnelles.

## 5. Sécurité et confidentialité

- Clés secrètes uniquement côté serveur (`SUPABASE_SECRET_KEY`, `OPENROUTER_API_KEY`).
- RLS activée sur toutes les tables. Les écritures sensibles (points, validation, certificats) passent par l'API serveur.
- Points : insertion unique par soumission (`impact_reward_once`), transactions en lecture seule côté client.
- Validation d'une soumission : membre de l'organisation, modérateur ou admin uniquement ; un état final (`approved`/`rejected`) n'est plus modifiable.
- Découvertes : coordonnées privées jamais exposées. La carte publique ne reçoit qu'une position arrondie (~1 km) et seulement si l'auteur a activé le partage.
- Profils privés par défaut, RTL complet pour l'arabe (`html[dir="rtl"]`, propriétés CSS logiques).

## 6. Hors-ligne / PWA

- `public/manifest.webmanifest` + `public/sw.js` (cache du shell, jamais les appels API).
- IndexedDB (`earthy-offline`) stocke les captures et soumissions en attente avec des identifiants `client_id` uniques.
- Synchronisation automatique au retour du réseau, ou manuelle depuis le journal ; l'idempotence serveur évite les doublons.
- L'analyse IA et les tuiles de carte dépendent du réseau.
# earthy
