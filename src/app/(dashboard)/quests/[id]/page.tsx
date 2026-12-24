"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarClock, MapPin, ShieldAlert, Star, Users } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { fileToDataUrl, newClientId, putLocalSubmission } from "@/lib/offline/db";
import { syncSubmission } from "@/lib/offline/sync";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { StatusBadge, SkillTag } from "@/components/ui/Indicators";
import { localizedSkill } from "@/components/impact/ImpactProgress";
import type { Quest, Submission } from "@/types";

export default function QuestDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t, lang, profile, toast } = useApp();
  const [quest, setQuest] = useState<Quest | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [description, setDescription] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mine, setMine] = useState<Submission[]>([]);

  const load = useCallback(async () => {
    try {
      const [q, s] = await Promise.all([
        apiFetch<{ quest: Quest }>(`/api/quests/${params.id}`),
        apiFetch<{ submissions: Submission[] }>("/api/submissions").catch(() => ({ submissions: [] })),
      ]);
      setQuest(q.quest);
      setMine(s.submissions.filter((x) => x.quest_id === params.id));
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function onPickProof(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast(t("errorGeneric"), "error");
      return;
    }
    setProof(await fileToDataUrl(file));
  }

  async function join() {
    setJoining(true);
    try {
      await apiFetch(`/api/quests/${params.id}/join`, { method: "POST" });
      setJoined(true);
      toast(t("joined"), "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : t("errorGeneric"), "error");
    } finally {
      setJoining(false);
    }
  }

  async function submit() {
    if (!profile || !quest) return;
    if (!description.trim() && !proof) {
      toast(t("contributionDescription"), "error");
      return;
    }
    setSubmitting(true);
    const clientId = newClientId();
    const local = {
      client_id: clientId,
      user_id: profile.id,
      quest_id: quest.id,
      description,
      proof_image: proof,
      sync: "pending" as const,
      created_at: new Date().toISOString(),
    };
    // Store locally first so the proof is never lost.
    await putLocalSubmission(local);
    const ok = await syncSubmission(local);
    setSubmitting(false);
    toast(ok ? t("submitted") : t("savedOffline"), ok ? "success" : "info");
    setDescription("");
    setProof(null);
    load();
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-5">
        <LoadingState label={t("loading")} />
      </main>
    );
  }
  if (notFound || !quest) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-5">
        <EmptyState title={t("noQuests")} />
        <div className="mt-4 text-center">
          <Button variant="secondary" onClick={() => router.push("/explore")}>
            {t("back")}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pt-5">
      <Link href="/explore" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-accent">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
        {t("back")}
      </Link>

      <article className="mt-1 space-y-5 rounded-3xl border-[3px] border-ink bg-surface p-5 shadow-toy">
        <header>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full border-2 border-ink bg-grape/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-grape">{quest.category}</span>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 font-display text-base font-semibold text-ink">
              <Star className="h-4 w-4 fill-ink" aria-hidden />+{quest.points_reward} {t("points")}
            </span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">{quest.title}</h1>
          <p className="mt-1 text-sm text-secondary">
            {t("organization")}: <span className="font-medium text-primary">{quest.organization?.name}</span>
            {quest.organization?.verification_status === "verified" && <span className="ms-2 text-xs text-impact">✓ {t("verify")}</span>}
          </p>
        </header>

        <p className="text-[15px] leading-relaxed text-primary">{quest.description}</p>

        <div className="grid gap-2 text-sm text-secondary sm:grid-cols-2">
          {quest.location_description && (
            <p className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden />
              {quest.location_description}
            </p>
          )}
          {quest.end_at && (
            <p className="inline-flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4" aria-hidden />
              {t("deadline")}: {new Date(quest.end_at).toLocaleDateString(lang === "ar" ? "ar" : lang === "en" ? "en-GB" : "fr-FR")}
            </p>
          )}
          <p className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4" aria-hidden />
            {quest.participants ?? 0}
            {quest.capacity ? ` / ${quest.capacity}` : ""} {t("participants")}
          </p>
        </div>

        {quest.instructions && (
          <section>
            <h2 className="mb-1.5 text-base font-semibold text-primary">{t("instructions")}</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-primary">{quest.instructions}</p>
          </section>
        )}

        {quest.safety_notes && (
          <section className="rounded-2xl border-2 border-ink bg-sun/40 p-4">
            <h2 className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-primary">
              <ShieldAlert className="h-4 w-4 text-amber" aria-hidden />
              {t("safety")}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-primary">{quest.safety_notes}</p>
          </section>
        )}

        {quest.skills && quest.skills.length > 0 && (
          <section>
            <h2 className="mb-1.5 text-base font-semibold text-primary">{t("skills")}</h2>
            <div className="flex flex-wrap gap-1.5">
              {quest.skills.map((s) => (
                <SkillTag key={s.id} label={localizedSkill(s, lang)} />
              ))}
            </div>
          </section>
        )}

        <p className="rounded-2xl border-2 border-ink/10 bg-canvas p-3 text-xs font-semibold text-secondary">{t("impactIntro")}</p>

        {!joined ? (
          <Button onClick={join} loading={joining} size="lg" className="w-full">
            {t("participate")}
          </Button>
        ) : (
          <p className="rounded-2xl border-2 border-ink bg-mint/25 px-4 py-3 text-center font-display text-sm font-semibold text-ink">✓ {t("joined")}</p>
        )}
      </article>

      {/* Submission form */}
      <section className="mt-5 space-y-4 rounded-3xl border-[3px] border-ink bg-surface p-5 shadow-toy-sm">
        <h2 className="text-lg font-semibold text-primary">{t("submitContribution")}</h2>
        <div>
          <label htmlFor="sub-desc" className="mb-1 block text-xs font-medium text-secondary">
            {t("contributionDescription")}
          </label>
          <textarea
            id="sub-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            maxLength={2000}
            className="w-full rounded-2xl border-2 border-ink/15 bg-surface p-3 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">{t("proofImage")}</label>
          {proof ? (
            <div className="relative overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={proof} alt="proof" className="max-h-56 w-full object-cover" />
              <button onClick={() => setProof(null)} className="absolute end-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
                {t("retake")}
              </button>
            </div>
          ) : (
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onPickProof} className="block w-full text-sm text-secondary file:me-3 file:min-h-[44px] file:rounded-xl file:border-0 file:bg-canvas file:px-4 file:text-sm file:font-medium file:text-primary" />
          )}
        </div>
        <Button onClick={submit} loading={submitting} variant="impact" size="lg" className="w-full">
          {t("send")}
        </Button>
      </section>

      {mine.length > 0 && (
        <section className="mt-5 space-y-2 pb-4">
          <h2 className="text-base font-semibold text-primary">{t("submissions")}</h2>
          {mine.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border-[3px] border-ink bg-surface p-3.5 shadow-toy-sm">
              <div className="min-w-0">
                <p className="truncate text-sm text-primary">{s.description || "-"}</p>
                <p className="text-xs text-secondary">{new Date(s.submitted_at).toLocaleDateString()}</p>
              </div>
              <StatusBadge status={s.status} />
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
