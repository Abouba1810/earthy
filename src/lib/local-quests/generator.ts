import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Language } from "@/types";

/**
 * Local quests: simple missions that adapt to the zone where the user is.
 * Data comes from free services (OpenStreetMap Overpass for nearby rivers,
 * parks, woods and beaches; OpenStreetMap Nominatim / BigDataCloud for the
 * city name). Quests are stored once per zone and language under a system
 * organization, with deterministic ids so nothing is duplicated.
 */

export const SYSTEM_ORG_ID = uuidFrom("earthy-local-org");
const SYSTEM_ORG_NAME = "Earthy Local";

type TemplateKey = "river" | "water" | "park" | "litter" | "tree" | "beach";
const ALL_TEMPLATE_KEYS: TemplateKey[] = ["river", "water", "park", "litter", "tree", "beach"];

export type LocalQuestRow = {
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
  status: string;
  created_at: string;
  organization?: { id: string; name: string; verification_status: string } | null;
  skills: unknown[];
  participants: number;
};

type Feature = { name: string; lat: number; lon: number };

type Features = {
  river: (Feature & { dist: number }) | null;
  park: (Feature & { dist: number }) | null;
  wood: (Feature & { dist: number }) | null;
  beach: (Feature & { dist: number }) | null;
  city: string | null;
};

function uuidFrom(input: string): string {
  const h = createHash("sha1").update(input).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Zone grid of about 5 km, so nearby users share the same local quests. */
export function zoneKey(lat: number, lon: number): string {
  const step = 0.05;
  const r = (v: number) => (Math.round(v / step) * step).toFixed(2);
  return `${r(lat)},${r(lon)}`;
}

function zoneCenter(zone: string): [number, number] {
  const [a, b] = zone.split(",").map(Number);
  return [a, b];
}

function questId(zone: string, key: TemplateKey, lang: Language): string {
  return uuidFrom(`earthy-local-quest:${zone}:${key}:${lang}`);
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const UA = "EarthyApp/1.0 (community exploration app)";

/* ------------------------------------------------------------ features */

type OverpassElement = {
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function overpassQuery(lat: number, lon: number): string {
  const p = `${lat},${lon}`;
  // One statement per feature type: each one has its own small limit so that
  // city nodes never push rivers and parks out of the result.
  return [
    "[out:json][timeout:15];",
    `nwr["waterway"~"^(river|canal)$"]["name"](around:10000,${p});out center 40;`,
    `nwr["leisure"~"^(park|garden)$"]["name"](around:6000,${p});out center 60;`,
    `nwr["natural"="wood"]["name"](around:10000,${p});out center 30;`,
    `nwr["natural"="beach"](around:10000,${p});out center 20;`,
    `node["place"~"^(city|town|village)$"](around:20000,${p});out center 40;`,
  ].join("");
}

async function fetchOverpass(lat: number, lon: number): Promise<OverpassElement[]> {
  const query = overpassQuery(lat, lon);
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];
  // Mirrors run in parallel: the first valid answer wins.
  const attempts = endpoints.map(async (url) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) throw new Error(`overpass ${res.status}`);
    const json = (await res.json()) as { elements?: OverpassElement[] };
    if (!Array.isArray(json.elements)) throw new Error("overpass: bad payload");
    return json.elements;
  });
  try {
    return await Promise.any(attempts);
  } catch {
    return [];
  }
}

const PLACE_RANK: Record<string, number> = { city: 0, town: 1, village: 2 };

function pickFeatures(elements: OverpassElement[], lat: number, lon: number): Features {
  const best: Record<string, (Feature & { dist: number; rank?: number }) | null> = {
    river: null,
    park: null,
    wood: null,
    beach: null,
  };
  let city: (Feature & { rank: number; dist: number }) | null = null;

  for (const el of elements) {
    const tags = el.tags ?? {};
    const pLat = el.lat ?? el.center?.lat;
    const pLon = el.lon ?? el.center?.lon;
    if (typeof pLat !== "number" || typeof pLon !== "number") continue;
    const name = tags.name?.trim();
    const dist = haversine(lat, lon, pLat, pLon);

    const consider = (slot: string, feature: Feature & { dist: number }) => {
      const cur = best[slot];
      if (!cur || feature.dist < cur.dist) best[slot] = feature;
    };

    if (tags.waterway === "river" || tags.waterway === "canal") {
      if (name) consider("river", { name, lat: pLat, lon: pLon, dist });
    } else if (tags.leisure === "park" || tags.leisure === "garden") {
      if (name) consider("park", { name, lat: pLat, lon: pLon, dist });
    } else if (tags.natural === "wood") {
      if (name) consider("wood", { name, lat: pLat, lon: pLon, dist });
    } else if (tags.natural === "beach") {
      if (name) consider("beach", { name, lat: pLat, lon: pLon, dist });
    } else if (tags.place && tags.place in PLACE_RANK && name) {
      const rank = PLACE_RANK[tags.place];
      if (!city || rank < city.rank || (rank === city.rank && dist < city.dist)) {
        city = { name, lat: pLat, lon: pLon, rank, dist };
      }
    }
  }

  return {
    river: best.river ?? null,
    park: best.park ?? null,
    wood: best.wood ?? null,
    beach: best.beach ?? null,
    city: city?.name ?? null,
  };
}

/** City name near the coordinates (free reverse geocoding, two providers). */
async function reverseCity(lat: number, lon: number, lang: Language): Promise<string | null> {
  const tryTrim = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${lat}&lon=${lon}&accept-language=${lang}`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const json = (await res.json()) as { address?: Record<string, unknown> };
      const a = json.address ?? {};
      const name = tryTrim(a.city) || tryTrim(a.town) || tryTrim(a.village) || tryTrim(a.municipality) || tryTrim(a.county);
      if (name) return name;
    }
  } catch {
    /* Fall back to the second provider. */
  }
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${lang}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const json = (await res.json()) as Record<string, unknown>;
      return tryTrim(json.city) || tryTrim(json.locality) || tryTrim(json.principalSubdivision) || null;
    }
  } catch {
    /* No city name: generic local quests are used. */
  }
  return null;
}

/* ------------------------------------------------------------ templates */

type Copy = {
  title: string;
  description: string;
  instructions: string;
  safety: string;
  location: string;
  points: number;
  category: string;
};

const SAFETY = {
  water: {
    fr: "Ne va pas dans l'eau. Ne ramasse pas d'objets coupants ou dangereux. Porte des gants. Les mineurs doivent être accompagnés d'un adulte.",
    en: "Do not go into the water. Do not pick up sharp or dangerous objects. Wear gloves. Minors must be accompanied by an adult.",
    ar: "لا تدخل إلى الماء. لا تلمس الأشياء الحادة أو الخطرة. ارتدِ قفازات. يجب أن يرافق القاصرَ شخصٌ بالغ.",
  },
  land: {
    fr: "Ne ramasse pas d'objets coupants ou dangereux. Porte des gants. Reste sur les chemins et respecte les lieux privés. Les mineurs doivent être accompagnés d'un adulte.",
    en: "Do not pick up sharp or dangerous objects. Wear gloves. Stay on paths and respect private places. Minors must be accompanied by an adult.",
    ar: "لا تلمس الأشياء الحادة أو الخطرة. ارتدِ قفازات. ابقَ في الممرات واحترم الأماكن الخاصة. يجب أن يرافق القاصرَ شخصٌ بالغ.",
  },
  tree: {
    fr: "Arrose avec modération. Ne casse pas de branches et ne cueille pas de plantes. Les mineurs doivent être accompagnés d'un adulte.",
    en: "Water with care. Do not break branches or pick plants. Minors must be accompanied by an adult.",
    ar: "اسقِ باعتدال. لا تكسر الأغصان ولا تقطف النباتات. يجب أن يرافق القاصرَ شخصٌ بالغ.",
  },
};

function waterQuest(lang: Language, river: Feature | null): Copy {
  if (river) {
    const n = river.name;
    if (lang === "en") {
      return {
        title: `Clean the banks of ${n}`,
        description: `Pick up plastic and litter along ${n}, the closest waterway to you.`,
        instructions: `1. Go to the banks of ${n}. 2. Pick up plastic and litter with gloves. 3. Take a photo of what you collected. 4. Write a few lines about what you found.`,
        safety: SAFETY.water.en,
        location: `Banks of ${n}`,
        points: 50,
        category: "environment",
      };
    }
    if (lang === "ar") {
      return {
        title: `تنظيف ضفاف ${n}`,
        description: `اجمع البلاستيك والنفايات على ضفاف ${n}، أقرب مجرى ماء إليك.`,
        instructions: `1. اذهب إلى ضفة ${n}. 2. اجمع البلاستيك والنفايات بقفازات. 3. التقط صورة لما جمعته. 4. اكتب سطوراً قليلة عما وجدته.`,
        safety: SAFETY.water.ar,
        location: `ضفاف ${n}`,
        points: 50,
        category: "environment",
      };
    }
    return {
      title: `Nettoyer les bords de ${n}`,
      description: `Ramasser les plastiques et les déchets au bord de ${n}, le cours d'eau le plus proche de toi.`,
      instructions: `1. Va au bord de ${n}. 2. Ramasse les plastiques et les déchets avec des gants. 3. Prends une photo de ta collecte. 4. Raconte en quelques lignes ce que tu as trouvé.`,
      safety: SAFETY.water.fr,
      location: `Bords de ${n}`,
      points: 50,
      category: "environment",
    };
  }
  if (lang === "en") {
    return {
      title: "Clean the closest waterway banks",
      description: "Pick up plastic and litter along the closest river, lake or canal.",
      instructions: "1. Go to the closest waterway (river, lake or canal). 2. Pick up plastic and litter with gloves. 3. Take a photo of what you collected. 4. Write a few lines about what you found.",
      safety: SAFETY.water.en,
      location: "Closest waterway",
      points: 50,
      category: "environment",
    };
  }
  if (lang === "ar") {
    return {
      title: "تنظيف ضفاف أقرب نقطة ماء",
      description: "اجمع البلاستيك والنفايات على ضفة أقرب نهر أو بحيرة أو قناة إليك.",
      instructions: "1. اذهب إلى أقرب نقطة ماء (نهر أو بحيرة أو قناة). 2. اجمع البلاستيك والنفايات بقفازات. 3. التقط صورة لما جمعته. 4. اكتب سطوراً قليلة عما وجدته.",
      safety: SAFETY.water.ar,
      location: "أقرب نقطة ماء",
      points: 50,
      category: "environment",
    };
  }
  return {
    title: "Nettoyer les bords du point d'eau le plus proche",
    description: "Ramasser les plastiques et les déchets au bord de la rivière, du lac ou du canal le plus proche de toi.",
    instructions: "1. Va au bord du point d'eau le plus proche (rivière, lac ou canal). 2. Ramasse les plastiques et les déchets avec des gants. 3. Prends une photo de ta collecte. 4. Raconte en quelques lignes ce que tu as trouvé.",
    safety: SAFETY.water.fr,
    location: "Point d'eau le plus proche",
    points: 50,
    category: "environment",
  };
}

function startsWithAny(name: string, prefixes: string[]): boolean {
  const low = name.toLowerCase();
  return prefixes.some((p) => low.startsWith(p));
}

function parkQuest(lang: Language, park: Feature & { dist: number }): Copy {
  const n = park.name;
  const frPlace = startsWithAny(n, ["parc", "jardin", "square", "espace"]) ? n : `le parc ${n}`;
  const enPlace = startsWithAny(n, ["park", "garden", "square"]) ? n : `${n} park`;
  const arPlace = startsWithAny(n, ["حديقة", "منتزه"]) ? n : `حديقة ${n}`;
  if (lang === "en") {
    return {
      title: `Clean up ${enPlace}`,
      description: `Pick up litter in ${enPlace}, the closest green space to you.`,
      instructions: `1. Go to ${enPlace}. 2. Pick up litter with gloves. 3. Take a photo of what you collected. 4. Describe what you found.`,
      safety: SAFETY.land.en,
      location: enPlace,
      points: 30,
      category: "environment",
    };
  }
  if (lang === "ar") {
    return {
      title: `تنظيف ${arPlace}`,
      description: `اجمع النفايات في ${arPlace}، أقرب مساحة خضراء إليك.`,
      instructions: `1. اذهب إلى ${arPlace}. 2. اجمع النفايات بقفازات. 3. التقط صورة لما جمعته. 4. صف ما وجدته.`,
      safety: SAFETY.land.ar,
      location: arPlace,
      points: 30,
      category: "environment",
    };
  }
  return {
    title: `Nettoyer ${frPlace}`,
    description: `Ramasser les déchets dans ${frPlace}, l'espace vert le plus proche de toi.`,
    instructions: `1. Va dans ${frPlace}. 2. Ramasse les déchets avec des gants. 3. Prends une photo de ta collecte. 4. Décris ce que tu as trouvé.`,
    safety: SAFETY.land.fr,
    location: frPlace.charAt(0).toUpperCase() + frPlace.slice(1),
    points: 30,
    category: "environment",
  };
}

function litterQuest(lang: Language, city: string | null): Copy {
  if (lang === "en") {
    return {
      title: city ? `Pick up 5 pieces of litter in ${city}` : "Pick up 5 pieces of litter in your street",
      description: city
        ? `Clean a small spot in ${city}: pick up at least 5 pieces of litter in your street or neighbourhood.`
        : "Clean a small spot in your neighbourhood: pick up at least 5 pieces of litter in your street.",
      instructions: "1. Take a bag and gloves. 2. Pick up at least 5 pieces of litter in your street or neighbourhood. 3. Take a photo of what you collected. 4. Describe where you found it.",
      safety: SAFETY.land.en,
      location: city ?? "Your neighbourhood",
      points: 20,
      category: "environment",
    };
  }
  if (lang === "ar") {
    return {
      title: city ? `اجمع 5 نفايات في ${city}` : "اجمع 5 نفايات في شارعك",
      description: city
        ? `نظّف جزءاً صغيراً من ${city}: اجمع 5 نفايات على الأقل في شارعك أو حيّك.`
        : "نظّف جزءاً صغيراً من حيّك: اجمع 5 نفايات على الأقل في شارعك.",
      instructions: "1. خذ كيساً وقفازات. 2. اجمع 5 نفايات على الأقل في شارعك أو حيّك. 3. التقط صورة لما جمعته. 4. صف أين وجدتها.",
      safety: SAFETY.land.ar,
      location: city ?? "حيّك",
      points: 20,
      category: "environment",
    };
  }
  return {
    title: city ? `Ramasser 5 déchets à ${city}` : "Ramasser 5 déchets dans ta rue",
    description: city
      ? `Nettoyer un petit coin de ${city} : ramasser au moins 5 déchets dans ta rue ou ton quartier.`
      : "Nettoyer un petit coin de ton quartier : ramasser au moins 5 déchets dans ta rue.",
    instructions: "1. Prends un sac et des gants. 2. Ramasse au moins 5 déchets dans ta rue ou ton quartier. 3. Prends une photo de ta collecte. 4. Décris où tu les as trouvés.",
    safety: SAFETY.land.fr,
    location: city ?? "Ton quartier",
    points: 20,
    category: "environment",
  };
}

function treeQuest(lang: Language, place: string | null): Copy {
  if (lang === "en") {
    return {
      title: place ? `Take care of a tree in ${place}` : "Take care of the closest tree",
      description: place
        ? `Water a young tree (if it is hot) or clean the ground around the closest tree in ${place}.`
        : "Water a young tree (if it is hot) or clean the ground around the closest tree to you.",
      instructions: "1. Find a tree near you. 2. If it is hot, water a young tree with a little water. Otherwise pick up litter at its base. 3. Take a photo of the tree. 4. Describe what you did.",
      safety: SAFETY.tree.en,
      location: place ? `Closest tree in ${place}` : "Closest tree",
      points: 30,
      category: "nature",
    };
  }
  if (lang === "ar") {
    return {
      title: place ? `اعتنِ بشجرة في ${place}` : "اعتنِ بأقرب شجرة",
      description: place
        ? `اسقِ شجرة صغيرة (إذا كان الجو حاراً) أو نظّف الأرض حول أقرب شجرة في ${place}.`
        : "اسقِ شجرة صغيرة (إذا كان الجو حاراً) أو نظّف الأرض حول أقرب شجرة إليك.",
      instructions: "1. ابحث عن شجرة قريبة منك. 2. إذا كان الجو حاراً، اسقِ شجرة صغيرة بقليل من الماء. وإلا فاجمع النفايات حول جذعها. 3. التقط صورة للشجرة. 4. صف ما فعلته.",
      safety: SAFETY.tree.ar,
      location: place ? `أقرب شجرة في ${place}` : "أقرب شجرة",
      points: 30,
      category: "nature",
    };
  }
  return {
    title: place ? `Prendre soin d'un arbre à ${place}` : "Prendre soin de l'arbre le plus proche",
    description: place
      ? `Arroser un jeune arbre (s'il fait chaud) ou nettoyer le sol autour de l'arbre le plus proche à ${place}.`
      : "Arroser un jeune arbre (s'il fait chaud) ou nettoyer le sol autour de l'arbre le plus proche de chez toi.",
    instructions: "1. Trouve un arbre près de chez toi. 2. S'il fait chaud, arrose un jeune arbre avec un peu d'eau. Sinon, ramasse les déchets à son pied. 3. Prends une photo de l'arbre. 4. Décris ce que tu as fait.",
    safety: SAFETY.tree.fr,
    location: place ? `Arbre le plus proche à ${place}` : "Arbre le plus proche",
    points: 30,
    category: "nature",
  };
}

function beachQuest(lang: Language, name: string): Copy {
  const frPlace = name && startsWithAny(name, ["plage", "baie", "calanque", "crique"]) ? `la ${name}` : name ? `la plage ${name}` : "la plage la plus proche de toi";
  const enPlace = name && startsWithAny(name, ["beach", "bay"]) ? name : name ? `${name} beach` : "the closest beach to you";
  const arPlace = name && startsWithAny(name, ["شاطئ"]) ? name : name ? `الشاطئ ${name}` : "أقرب شاطئ إليك";
  const frLoc = frPlace.replace(/^la /, "");
  if (lang === "en") {
    return {
      title: name ? `Clean ${enPlace}` : "Clean the closest beach",
      description: `Pick up plastic and litter on ${enPlace}.`,
      instructions: "1. Go to the beach. 2. Pick up plastic and litter with gloves. 3. Take a photo of what you collected. 4. Describe what you found.",
      safety: SAFETY.water.en,
      location: enPlace.charAt(0).toUpperCase() + enPlace.slice(1),
      points: 50,
      category: "environment",
    };
  }
  if (lang === "ar") {
    return {
      title: name ? `تنظيف ${arPlace}` : "تنظيف أقرب شاطئ",
      description: `اجمع البلاستيك والنفايات على ${arPlace}.`,
      instructions: "1. اذهب إلى الشاطئ. 2. اجمع البلاستيك والنفايات بقفازات. 3. التقط صورة لما جمعته. 4. صف ما وجدته.",
      safety: SAFETY.water.ar,
      location: arPlace,
      points: 50,
      category: "environment",
    };
  }
  return {
    title: name ? `Nettoyer ${frPlace}` : "Nettoyer la plage la plus proche",
    description: `Ramasser les plastiques et les déchets sur ${frPlace}.`,
    instructions: "1. Va à la plage. 2. Ramasse les plastiques et les déchets avec des gants. 3. Prends une photo de ta collecte. 4. Décris ce que tu as trouvé.",
    safety: SAFETY.water.fr,
    location: frLoc.charAt(0).toUpperCase() + frLoc.slice(1),
    points: 50,
    category: "environment",
  };
}

type BuiltQuest = { key: TemplateKey; copy: Copy; lat: number; lon: number };

function buildQuests(lang: Language, zone: string, f: Features): BuiltQuest[] {
  const center = zoneCenter(zone);
  const out: BuiltQuest[] = [];

  // 1. Water cleanup (named river/canal when found, generic otherwise).
  if (f.river) out.push({ key: "river", copy: waterQuest(lang, f.river), lat: f.river.lat, lon: f.river.lon });
  else out.push({ key: "water", copy: waterQuest(lang, null), lat: center[0], lon: center[1] });

  // 2. Tree care (named wood, then city, then generic).
  const treePlace = f.wood?.name || f.city || null;
  out.push({
    key: "tree",
    copy: treeQuest(lang, treePlace),
    lat: f.wood?.lat ?? center[0],
    lon: f.wood?.lon ?? center[1],
  });

  // 3. Litter: named park when found, generic street cleanup otherwise.
  if (f.park) out.push({ key: "park", copy: parkQuest(lang, f.park), lat: f.park.lat, lon: f.park.lon });
  else out.push({ key: "litter", copy: litterQuest(lang, f.city), lat: center[0], lon: center[1] });

  // 4. Beach cleanup when a beach is near.
  if (f.beach) out.push({ key: "beach", copy: beachQuest(lang, f.beach.name), lat: f.beach.lat, lon: f.beach.lon });

  return out;
}

/* ------------------------------------------------------------ storage */

const QUEST_SELECT =
  "id, organization_id, title, description, instructions, safety_notes, category, location_description, latitude, longitude, start_at, end_at, points_reward, capacity, status, created_at, min_age, organization:organizations(id, name, verification_status), quest_participants(id)";

function mapQuest(q: Record<string, unknown>): LocalQuestRow {
  const { quest_participants, ...rest } = q;
  return {
    ...(rest as LocalQuestRow),
    skills: [],
    participants: Array.isArray(quest_participants) ? quest_participants.length : 0,
  };
}

async function loadQuests(admin: SupabaseClient, ids: string[]): Promise<LocalQuestRow[]> {
  const { data } = await admin.from("quests").select(QUEST_SELECT).in("id", ids).eq("status", "published").order("points_reward", { ascending: false });
  return ((data ?? []) as Record<string, unknown>[]).map(mapQuest);
}

async function discoverFeatures(lat: number, lon: number, lang: Language): Promise<Features> {
  const [elements, city] = await Promise.all([
    fetchOverpass(lat, lon).catch(() => [] as OverpassElement[]),
    reverseCity(lat, lon, lang).catch(() => null),
  ]);
  const f = pickFeatures(elements, lat, lon);
  return { ...f, city: f.city || city };
}

export async function getLocalQuests(lat: number, lon: number, lang: Language): Promise<LocalQuestRow[]> {
  const admin = supabaseAdmin();
  const zone = zoneKey(lat, lon);
  const ids = ALL_TEMPLATE_KEYS.map((k) => questId(zone, k, lang));

  const existing = await loadQuests(admin, ids);
  if (existing.length) return existing;

  const features = await discoverFeatures(lat, lon, lang);
  const built = buildQuests(lang, zone, features);
  const now = new Date().toISOString();

  // System organization that owns all local quests.
  await admin.from("organizations").upsert(
    {
      id: SYSTEM_ORG_ID,
      name: SYSTEM_ORG_NAME,
      description: "Missions locales générées selon ta zone : cours d'eau, parcs, arbres et déchets près de chez toi.",
      category: "community",
      verification_status: "verified",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const rows = built.map((b) => ({
    id: questId(zone, b.key, lang),
    organization_id: SYSTEM_ORG_ID,
    title: b.copy.title,
    description: b.copy.description,
    instructions: b.copy.instructions,
    safety_notes: b.copy.safety,
    category: b.copy.category,
    location_description: b.copy.location,
    latitude: b.lat,
    longitude: b.lon,
    start_at: null,
    end_at: null,
    points_reward: b.copy.points,
    capacity: null,
    status: "published",
    min_age: 13,
    created_at: now,
  }));
  await admin.from("quests").upsert(rows, { onConflict: "id", ignoreDuplicates: true });

  return loadQuests(admin, rows.map((r) => r.id));
}
