"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Camera, LocateFixed, Flag, Star } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/Overlay";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/Feedback";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { DiscoveryCard } from "@/components/discovery/DiscoveryCard";
import { QuestCard } from "@/components/quests/QuestCard";
import { CaptureFlow } from "@/components/capture/CaptureFlow";
import type { MapItem } from "@/components/map/ExploreMap";
import type { Discovery, DiscoveryCategory, Quest } from "@/types";

const ExploreMap = dynamic(() => import("@/components/map/ExploreMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-canvas text-xs font-bold text-secondary">…</div>,
});

const CATEGORIES: DiscoveryCategory[] = ["nature", "heritage", "art", "place", "event", "other"];
const CAT_COLORS: Record<DiscoveryCategory, string> = {
  nature: "#22C55E",
  heritage: "#8B5CF6",
  art: "#FFB020",
  place: "#2F8CFF",
  event: "#FF6B5E",
  other: "#7B8BA8",
};

type PublicDiscovery = Discovery & { lat?: number | null; lon?: number | null };

function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export default function ExplorePage() {
  const { t, lang, profile, toast } = useApp();
  const [discoveries, setDiscoveries] = useState<PublicDiscovery[]>([]);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedCats, setSelectedCats] = useState<DiscoveryCategory[]>([]);
  const [selectedDiscovery, setSelectedDiscovery] = useState<PublicDiscovery | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [localQuests, setLocalQuests] = useState<Quest[]>([]);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [adding, setAdding] = useState(false);
  const [locationNote, setLocationNote] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [d, q] = await Promise.all([
        apiFetch<{ discoveries: PublicDiscovery[] }>("/api/discoveries?public=1"),
        apiFetch<{ quests: Quest[] }>("/api/quests"),
      ]);
      setDiscoveries(d.discoveries ?? []);
      setQuests(q.quests ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    load();
  }, [load]);

  // Ask for the position at page start to center the map on the user and show nearby quests first.
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c: [number, number] = [p.coords.latitude, p.coords.longitude];
        setPos(c);
        setFocus(c);
      },
      () => {
        /* The user can still tap the locate button later. */
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  }, []);

  // Local quests for the zone of the user (river, park, trees, beach around).
  useEffect(() => {
    if (!pos) return;
    let cancelled = false;
    const [lat, lon] = pos;
    apiFetch<{ quests: Quest[] }>(`/api/local-quests?lat=${lat}&lon=${lon}&lang=${lang}`)
      .then((res) => {
        if (!cancelled) setLocalQuests(res.quests ?? []);
      })
      .catch(() => {
        /* Keep the organization quests only. */
      });
    return () => {
      cancelled = true;
    };
  }, [pos, lang]);

  // Organization quests + local quests of the zone, without duplicates.
  const allQuests = useMemo(() => {
    const seen = new Set(quests.map((q) => q.id));
    return [...quests, ...localQuests.filter((q) => !seen.has(q.id))];
  }, [quests, localQuests]);

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocationNote(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c: [number, number] = [p.coords.latitude, p.coords.longitude];
        setPos(c);
        setFocus(c);
      },
      () => setLocationNote(true),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  // Quests available to the user, nearest first when the position is known.
  const questsSorted = useMemo(() => {
    if (!pos) return allQuests.map((q) => ({ quest: q, distance: null as number | null }));
    return allQuests
      .map((q) => ({
        quest: q,
        distance: typeof q.latitude === "number" && typeof q.longitude === "number" ? distanceKm(pos, [q.latitude, q.longitude]) : null,
      }))
      .sort((a, b) => (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY));
  }, [allQuests, pos]);

  const filtered = useMemo(
    () => (selectedCats.length ? discoveries.filter((d) => selectedCats.includes(d.category)) : discoveries),
    [discoveries, selectedCats]
  );

  const markers = useMemo<MapItem[]>(() => {
    const items: MapItem[] = [];
    for (const d of filtered) {
      if (typeof d.lat === "number" && typeof d.lon === "number") {
        items.push({ id: d.id, lat: d.lat, lon: d.lon, kind: "discovery", label: d.title, color: CAT_COLORS[d.category] });
      }
    }
    for (const q of allQuests) {
      if (typeof q.latitude === "number" && typeof q.longitude === "number") {
        items.push({ id: q.id, lat: q.latitude, lon: q.longitude, kind: "quest", label: q.title, color: "#FFD23F" });
      }
    }
    return items;
  }, [filtered, allQuests]);

  function onSelectMarker(id: string, kind: "discovery" | "quest") {
    if (kind === "discovery") {
      const d = discoveries.find((x) => x.id === id);
      if (d) setSelectedDiscovery(d);
    } else {
      window.location.href = `/quests/${id}`;
    }
  }

  async function addToJournal(d: PublicDiscovery) {
    setAdding(true);
    try {
      await apiFetch("/api/discoveries", {
        method: "POST",
        body: JSON.stringify({ copy_from: d.id, title: d.title }),
      });
      toast(t("addToJournalDone"), "success");
      setSelectedDiscovery(null);
    } catch {
      toast(t("errorGeneric"), "error");
    } finally {
      setAdding(false);
    }
  }

  async function report(d: PublicDiscovery) {
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({ content_type: "discovery", content_id: d.id, reason: "Reported from Explore" }),
      });
      toast(t("reportSent"), "success");
    } catch {
      toast(t("errorGeneric"), "error");
    }
  }

  const pillActive = "border-ink bg-accent text-white shadow-toy-sm";
  const pillIdle = "border-ink/15 bg-surface text-ink shadow-[0_2px_0_0_rgba(27,42,74,0.18)]";

  return (
    <main className="relative h-dvh overflow-hidden">
      <div className="absolute inset-0">
        <ExploreMap center={pos ?? [48.8566, 2.3522]} markers={markers} onSelect={onSelectMarker} focus={focus} />
      </div>

      {/* Top bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-start justify-between gap-2 p-4">
        <div className="pointer-events-auto rounded-3xl border-[3px] border-ink bg-surface/95 px-4 py-2.5 shadow-toy-sm backdrop-blur">
          <h1 className="font-display text-lg font-semibold leading-tight text-ink">{t("exploreTitle")}</h1>
          <p className="text-[11px] font-semibold text-secondary">{t("privateLocationNote")}</p>
        </div>
        <div className="pointer-events-auto rounded-2xl border-[3px] border-ink bg-surface px-2 shadow-toy-sm">
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Filters */}
      <div className="absolute inset-x-0 top-[92px] z-[500] flex gap-2 overflow-x-auto px-4 pb-2 pt-0.5" style={{ scrollbarWidth: "none" }}>
        <button
          onClick={() => setSelectedCats([])}
          aria-pressed={selectedCats.length === 0}
          className={`min-h-[36px] shrink-0 rounded-full border-2 px-3.5 text-xs font-extrabold transition-all ${
            selectedCats.length === 0 ? pillActive : pillIdle
          }`}
        >
          {t("all")}
        </button>
        {CATEGORIES.map((c) => {
          const active = selectedCats.includes(c);
          return (
            <button
              key={c}
              onClick={() => setSelectedCats((prev) => (active ? prev.filter((x) => x !== c) : [...prev, c]))}
              aria-pressed={active}
              className={`min-h-[36px] shrink-0 rounded-full border-2 px-3.5 text-xs font-extrabold transition-all ${
                active ? pillActive : pillIdle
              }`}
            >
              {t(`cat_${c}` as "cat_other")}
            </button>
          );
        })}
      </div>

      {/* Right-side buttons */}
      <div className="absolute end-4 top-1/2 z-[500] flex -translate-y-1/2 flex-col gap-2">
        <button
          onClick={locateMe}
          aria-label={t("myPosition")}
          className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink bg-surface text-accent shadow-toy active:translate-y-[3px] active:shadow-none"
        >
          <LocateFixed className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {locationNote && (
        <p className="absolute inset-x-4 top-[140px] z-[500] rounded-2xl border-[3px] border-ink bg-sun px-3 py-2 text-center text-xs font-bold text-ink shadow-toy-sm">
          {t("locationDenied")}
        </p>
      )}

      {/* Capture button */}
      <button
        onClick={() => setCaptureOpen(true)}
        aria-label={t("capture")}
        className="fixed bottom-24 left-1/2 z-[950] flex h-[68px] w-[68px] -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-ink bg-sun text-ink shadow-toy-lg transition-all active:translate-y-[3px] active:shadow-toy-sm"
      >
        <Camera className="h-7 w-7" aria-hidden />
      </button>

      {/* Bottom sheet: lists */}
      <section className="absolute inset-x-0 bottom-0 z-[400] max-h-[38dvh] overflow-y-auto rounded-t-[2rem] border-t-[3px] border-ink bg-surface px-4 pb-28 pt-3 shadow-[0_-8px_0_rgba(27,42,74,0.12)]">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-ink/20" aria-hidden />
        {loading ? (
          <LoadingState label={t("loading")} />
        ) : error ? (
          <ErrorState message={t("errorGeneric")} actionLabel={t("retry")} onAction={() => { setLoading(true); load(); }} />
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="mb-2 flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                <Star className="h-4 w-4 fill-sun text-ink" aria-hidden />
                {t("questsNear")}
                {!pos && <span className="ms-1 text-[11px] font-bold text-secondary">{t("locating")}</span>}
              </h2>
              {questsSorted.length ? (
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
                  {questsSorted.map(({ quest: q, distance }) => (
                    <div key={q.id} className="w-72 shrink-0">
                      <QuestCard quest={q} distanceKm={distance} />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title={t("noQuests")} />
              )}
            </div>
            <div>
              <h2 className="mb-2 font-display text-base font-semibold text-ink">{t("discoveriesNear")}</h2>
              {filtered.length ? (
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
                  {filtered.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDiscovery(d)}
                      className="w-44 shrink-0 overflow-hidden rounded-2xl border-[3px] border-ink bg-surface text-start shadow-toy-sm transition-all hover:-translate-y-0.5"
                    >
                      <div className="h-28 w-full border-b-[3px] border-ink bg-canvas">
                        {d.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={d.image_url} alt={d.title} className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="p-2.5">
                        <p className="text-[10px] font-extrabold uppercase text-sky">{t(`cat_${d.category}` as "cat_other")}</p>
                        <p className="line-clamp-2 font-display text-xs font-semibold text-ink">{d.title}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState title={t("noDiscoveries")} />
              )}
            </div>
          </div>
        )}
      </section>

      <BottomSheet open={!!selectedDiscovery} onClose={() => setSelectedDiscovery(null)} title={t("discoveriesNear")}>
        {selectedDiscovery && (
          <div className="space-y-4">
            <DiscoveryCard discovery={selectedDiscovery} authorName={selectedDiscovery.user_id === profile?.id ? profile?.display_name : null} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => addToJournal(selectedDiscovery)} loading={adding} className="flex-1">
                {t("addToJournal")}
              </Button>
              <Button variant="secondary" onClick={() => report(selectedDiscovery)}>
                <Flag className="h-4 w-4" aria-hidden />
                {t("report")}
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>

      <CaptureFlow open={captureOpen} onClose={() => setCaptureOpen(false)} onSaved={() => load()} />
    </main>
  );
}
