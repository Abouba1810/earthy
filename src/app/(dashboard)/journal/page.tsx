"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, BookOpen, Grid2x2, List, RefreshCw, Search, Trash2, Flag, User } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { listLocalDiscoveries, type OfflineDiscovery } from "@/lib/offline/db";
import { syncAllPending, syncDiscovery } from "@/lib/offline/sync";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/Overlay";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { DiscoveryCard } from "@/components/discovery/DiscoveryCard";
import type { Discovery, DiscoveryCategory } from "@/types";

type Item = Discovery & { localSrc?: string | null; sync?: "pending" | "syncing" | "failed" | "synced"; offline?: boolean };

const CATEGORIES: DiscoveryCategory[] = ["nature", "heritage", "art", "place", "event", "other"];

function localToItem(d: OfflineDiscovery): Item {
  return {
    id: `local:${d.client_id}`,
    client_id: d.client_id,
    title: d.title,
    description: d.description,
    fun_fact: d.fun_fact,
    category: d.category as DiscoveryCategory,
    image_url: null,
    localSrc: d.image,
    tags: d.tags,
    rarity: (d.rarity as Item["rarity"]) ?? "common",
    analysis_status: d.analysis_status,
    created_at: d.created_at,
    sync: d.sync,
    offline: true,
  };
}

export default function JournalPage() {
  const { t, lang, profile, toast, signOut } = useApp();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"grid" | "timeline">("grid");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DiscoveryCategory | "all">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [selected, setSelected] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [server, local] = await Promise.all([
        apiFetch<{ discoveries: Discovery[] }>("/api/discoveries").catch(() => ({ discoveries: [] as Discovery[] })),
        listLocalDiscoveries(profile.id).catch(() => [] as OfflineDiscovery[]),
      ]);
      const serverItems: Item[] = server.discoveries
        .filter((d) => showArchived || !d.archived)
        .map((d) => ({ ...d }));
      const serverClientIds = new Set(serverItems.map((s) => s.client_id).filter(Boolean));
      const localItems = local.filter((l) => !serverClientIds.has(l.client_id)).map(localToItem);
      setPendingCount(local.filter((l) => l.sync !== "synced").length);
      setItems([...localItems, ...serverItems].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    } finally {
      setLoading(false);
    }
  }, [profile, showArchived]);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-sync pending items when the browser goes back online.
  useEffect(() => {
    async function onOnline() {
      if (!profile) return;
      const { synced } = await syncAllPending(profile.id);
      if (synced > 0) {
        toast(t("synced"), "success");
        load();
      }
    }
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [profile, toast, t, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((d) => {
      if (category !== "all" && d.category !== category) return false;
      if (q && !`${d.title} ${d.description} ${d.tags?.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, query, category]);

  async function syncNow() {
    if (!profile) return;
    setBusy(true);
    const { synced, failed } = await syncAllPending(profile.id);
    setBusy(false);
    toast(synced > 0 ? `${t("synced")} (${synced})` : failed > 0 ? t("errorGeneric") : t("synced"), synced > 0 ? "success" : "info");
    load();
  }

  async function syncOne(item: Item) {
    if (!profile || !item.offline || !item.client_id) return;
    const local = (await listLocalDiscoveries(profile.id)).find((x) => x.client_id === item.client_id);
    if (!local) return;
    setBusy(true);
    const ok = await syncDiscovery(local);
    setBusy(false);
    if (ok) toast(t("synced"), "success");
    else toast(t("errorGeneric"), "error");
    setSelected(null);
    load();
  }

  async function archive(item: Item) {
    if (item.offline) return;
    try {
      await apiFetch(`/api/discoveries/${item.id}`, { method: "PATCH", body: JSON.stringify({ archived: !showArchived }) });
      toast(t("archive"), "success");
      setSelected(null);
      load();
    } catch {
      toast(t("errorGeneric"), "error");
    }
  }

  async function remove(item: Item) {
    if (item.offline && item.client_id) {
      const { deleteLocalDiscovery } = await import("@/lib/offline/db");
      await deleteLocalDiscovery(item.client_id);
    } else {
      try {
        await apiFetch(`/api/discoveries/${item.id}`, { method: "DELETE" });
      } catch {
        toast(t("errorGeneric"), "error");
        return;
      }
    }
    toast(t("delete"), "success");
    setSelected(null);
    load();
  }

  async function report(item: Item) {
    if (item.offline) return;
    try {
      await apiFetch("/api/reports", { method: "POST", body: JSON.stringify({ content_type: "discovery", content_id: item.id, reason: "Reported from journal" }) });
      toast(t("reportSent"), "success");
    } catch {
      toast(t("errorGeneric"), "error");
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-5">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{t("journalTitle")}</h1>
          <p className="mt-0.5 text-xs font-semibold text-secondary">
            {profile ? `${profile.display_name} · @${profile.username}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <LanguageSwitcher compact />
          <Link href="/terms" className="flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-surface" aria-label={t("termsLink")}>
            <User className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </header>

      {/* Search and filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="min-h-[46px] w-full rounded-2xl border-2 border-ink/15 bg-surface ps-9 pe-3 text-sm font-semibold text-ink shadow-[0_2px_0_0_rgba(27,42,74,0.12)] placeholder:text-secondary/70 focus:border-accent focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setCategory("all")}
            className={`min-h-[36px] shrink-0 rounded-full border-2 px-3.5 text-xs font-extrabold ${category === "all" ? "border-ink bg-accent text-white shadow-toy-sm" : "border-ink/15 bg-surface text-ink shadow-[0_2px_0_0_rgba(27,42,74,0.18)]"}`}
          >
            {t("all")}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`min-h-[36px] shrink-0 rounded-full border-2 px-3.5 text-xs font-extrabold ${category === c ? "border-ink bg-accent text-white shadow-toy-sm" : "border-ink/15 bg-surface text-ink shadow-[0_2px_0_0_rgba(27,42,74,0.18)]"}`}
            >
              {t(`cat_${c}` as "cat_other")}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-2xl border-2 border-ink/15 bg-surface p-0.5">
            <button onClick={() => setView("grid")} aria-pressed={view === "grid"} className={`flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold ${view === "grid" ? "bg-sun text-ink" : "text-secondary"}`}>
              <Grid2x2 className="h-4 w-4" aria-hidden />
              {t("grid")}
            </button>
            <button onClick={() => setView("timeline")} aria-pressed={view === "timeline"} className={`flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold ${view === "timeline" ? "bg-sun text-ink" : "text-secondary"}`}>
              <List className="h-4 w-4" aria-hidden />
              {t("timeline")}
            </button>
          </div>
          <label className="flex items-center gap-1.5 text-xs text-secondary">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-4 w-4 accent-accent" />
            {t("showArchived")}
          </label>
        </div>
        {pendingCount > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-sun/40 px-3 py-2 text-xs font-bold text-ink">
            <span>{t("savedOffline")} ({pendingCount})</span>
            <Button size="sm" variant="secondary" onClick={syncNow} loading={busy}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              {t("syncNow")}
            </Button>
          </div>
        )}
      </div>

      {/* Portfolio link */}
      <Link href="/impact" className="mt-4 flex items-center justify-between rounded-3xl border-[3px] border-ink bg-gradient-to-r from-sun/50 via-surface to-mint/20 p-4 shadow-toy-sm">
        <div>
          <p className="font-display text-sm font-semibold text-ink">{t("portfolio")} · {t("impactTitle")}</p>
          <p className="text-xs text-secondary">{t("impactIntro")}</p>
        </div>
        <span className="text-accent rtl:rotate-180" aria-hidden>→</span>
      </Link>

      {/* Items */}
      <section className="mt-5">
        {loading ? (
          <LoadingState label={t("loading")} />
        ) : filtered.length === 0 ? (
          <EmptyState title={t("emptyJournal")} icon={<BookOpen className="h-7 w-7" />} />
        ) : view === "grid" ? (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map((item) => (
              <button key={item.id} onClick={() => setSelected(item)} className="text-start">
                <DiscoveryCard discovery={item} compact flipOnClick={false} />
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelected(item)}
                className="flex w-full items-center gap-3 rounded-2xl border-[3px] border-ink bg-surface p-3 text-start shadow-toy-sm"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-canvas">
                  {(item.localSrc ?? item.image_url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={(item.localSrc ?? item.image_url) as string} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase text-accent">{t(`cat_${item.category}` as "cat_other")}</p>
                  <p className="truncate text-sm font-semibold text-primary">{item.title}</p>
                  <p className="text-xs text-secondary">
                    {new Date(item.created_at).toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR")}
                    {item.sync === "pending" ? ` · ${t("syncPending")}` : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="mt-8 flex justify-center">
        <Button variant="ghost" size="sm" onClick={signOut}>
          {t("logout")}
        </Button>
      </div>

      <BottomSheet open={!!selected} onClose={() => setSelected(null)} title={selected?.title ?? ""}>
        {selected && (
          <div className="space-y-4">
            <DiscoveryCard discovery={selected} authorName={profile?.display_name} />
            {selected.sync && selected.sync !== "synced" && (
              <div className="flex items-center justify-between rounded-2xl border-2 border-ink bg-sun/40 px-3 py-2 text-xs font-bold text-ink">
                <span>{t("syncPending")}</span>
                <Button size="sm" variant="secondary" onClick={() => syncOne(selected)} loading={busy}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  {t("retry")}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {!selected.offline && (
                <>
                  <Button variant="secondary" onClick={() => archive(selected)}>
                    <Archive className="h-4 w-4" aria-hidden />
                    {t("archive")}
                  </Button>
                  <Button variant="secondary" onClick={() => remove(selected)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                    {t("delete")}
                  </Button>
                  <Button variant="ghost" onClick={() => report(selected)}>
                    <Flag className="h-4 w-4" aria-hidden />
                    {t("report")}
                  </Button>
                </>
              )}
              {selected.offline && (
                <Button variant="danger" onClick={() => remove(selected)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {t("delete")}
                </Button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </main>
  );
}
