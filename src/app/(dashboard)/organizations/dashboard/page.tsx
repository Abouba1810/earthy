"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Check, Clock, Pencil, Plus, RotateCcw, Users, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { StatusBadge } from "@/components/ui/Indicators";
import type { Opportunity, Quest, Submission } from "@/types";

type Membership = { role: string; organization: { id: string; name: string; description: string; category: string; verification_status: string } };
type Skill = { id: string; name: string };

export default function OrganizationDashboardPage() {
  const { t, profile, toast } = useApp();
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [orgForm, setOrgForm] = useState({ name: "", description: "", category: "community" });
  const [questForm, setQuestForm] = useState({ title: "", description: "", instructions: "", safety_notes: "", category: "environment", location_description: "", points_reward: 20, skill_ids: [] as string[] });
  const emptyOppForm = { title: "", description: "", type: "workshop", requirements: "", minimum_level: "explorer", deadline: "", capacity: "" };
  const [oppForm, setOppForm] = useState(emptyOppForm);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [editingOppId, setEditingOppId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const org = memberships[0]?.organization ?? null;

  const load = useCallback(async () => {
    try {
      const m = await apiFetch<{ memberships: Membership[] }>("/api/organizations");
      setMemberships(m.memberships ?? []);
      const [s, q, sk, o] = await Promise.all([
        apiFetch<{ submissions: Submission[] }>("/api/submissions?mode=review"),
        apiFetch<{ quests: Quest[] }>("/api/quests"),
        apiFetch<{ skills: Skill[] }>("/api/skills"),
        apiFetch<{ opportunities: Opportunity[] }>("/api/opportunities?scope=org"),
      ]);
      setSubmissions(s.submissions ?? []);
      setQuests(q.quests ?? []);
      setSkills(sk.skills ?? []);
      setOpportunities(o.opportunities ?? []);
    } catch {
      toast(t("errorGeneric"), "error");
    } finally {
      setLoading(false);
    }
  }, [toast, t]);

  useEffect(() => {
    if (profile) load();
  }, [profile, load]);

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/organizations", { method: "POST", body: JSON.stringify(orgForm) });
      toast(t("orgCreate"), "success");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function createQuest(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setBusy(true);
    try {
      await apiFetch("/api/quests", { method: "POST", body: JSON.stringify({ ...questForm, organization_id: org.id, points_reward: Number(questForm.points_reward) }) });
      toast(t("publish"), "success");
      setQuestForm({ title: "", description: "", instructions: "", safety_notes: "", category: "environment", location_description: "", points_reward: 20, skill_ids: [] });
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  function opportunityPayload() {
    return {
      title: oppForm.title,
      description: oppForm.description,
      type: oppForm.type,
      requirements: oppForm.requirements,
      minimum_level: oppForm.minimum_level,
      deadline: oppForm.deadline ? new Date(`${oppForm.deadline}T23:59:59`).toISOString() : null,
      capacity: oppForm.capacity ? Number(oppForm.capacity) : null,
    };
  }

  async function saveOpportunity(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setBusy(true);
    try {
      if (editingOppId) {
        await apiFetch(`/api/opportunities/${editingOppId}`, { method: "PATCH", body: JSON.stringify(opportunityPayload()) });
      } else {
        await apiFetch("/api/opportunities", { method: "POST", body: JSON.stringify({ ...opportunityPayload(), organization_id: org.id }) });
      }
      toast(editingOppId ? t("save") : t("createOpportunity"), "success");
      setOppForm(emptyOppForm);
      setEditingOppId(null);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  function startEditOpportunity(o: Opportunity) {
    setEditingOppId(o.id);
    setOppForm({
      title: o.title,
      description: o.description,
      type: o.type,
      requirements: o.requirements ?? "",
      minimum_level: o.minimum_level,
      deadline: o.deadline ? new Date(o.deadline).toISOString().slice(0, 10) : "",
      capacity: typeof o.capacity === "number" ? String(o.capacity) : "",
    });
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }

  function cancelEditOpportunity() {
    setEditingOppId(null);
    setOppForm(emptyOppForm);
  }

  async function toggleOpportunity(o: Opportunity) {
    setBusy(true);
    try {
      const status = o.status === "closed" ? "published" : "closed";
      await apiFetch(`/api/opportunities/${o.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast(t("save"), "success");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function updateApplication(oppId: string, userId: string, status: "accepted" | "rejected" | "completed") {
    setBusy(true);
    try {
      await apiFetch(`/api/opportunities/${oppId}/apply`, { method: "PATCH", body: JSON.stringify({ user_id: userId, status }) });
      toast(t("save"), "success");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  async function review(id: string, decision: "approved" | "rejected" | "needs_revision") {
    const comment = decision === "rejected" ? window.prompt(t("comment")) ?? undefined : undefined;
    setBusy(true);
    try {
      await apiFetch(`/api/submissions/${id}/review`, { method: "POST", body: JSON.stringify({ decision, comment }) });
      toast(t("save"), "success");
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-5">
        <LoadingState label={t("loading")} />
      </main>
    );
  }

  const input = "min-h-[44px] w-full rounded-xl border border-hairline bg-surface px-3 text-sm focus:border-accent focus:outline-none";

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pt-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-primary">
            <Building2 className="h-6 w-6 text-accent" aria-hidden />
            {t("orgDashboard")}
          </h1>
          <p className="mt-1 text-xs text-secondary">{profile?.display_name}</p>
        </div>
        <Link href="/explore" className="text-sm text-accent hover:underline">
          Earthy
        </Link>
      </header>

      {!org ? (
        <form onSubmit={createOrg} className="space-y-3 rounded-3xl border border-hairline bg-surface p-5">
          <h2 className="text-lg font-semibold text-primary">{t("orgCreate")}</h2>
          <p className="text-xs text-secondary">{t("orgVerifiedNote")}</p>
          <input required placeholder={t("orgName")} value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} className={input} />
          <textarea placeholder={t("orgDescription")} value={orgForm.description} onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })} className="w-full rounded-xl border border-hairline bg-surface p-3 text-sm" rows={3} />
          <select value={orgForm.category} onChange={(e) => setOrgForm({ ...orgForm, category: e.target.value })} className={input} aria-label={t("orgCategory")}>
            {["ngo", "training", "workshop", "event", "community", "environment", "education", "culture", "other"].map((c) => (
              <option key={c} value={c}>
                {t(`orgCat_${c}` as "orgCat_other")}
              </option>
            ))}
          </select>
          <Button type="submit" loading={busy} className="w-full">
            <Plus className="h-4 w-4" aria-hidden />
            {t("orgCreate")}
          </Button>
        </form>
      ) : (
        <>
          <div className="rounded-2xl border border-hairline bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-primary">{org.name}</h2>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${org.verification_status === "verified" ? "bg-impact/10 text-impact" : "bg-amber/10 text-amber"}`}>
                {org.verification_status}
              </span>
            </div>
            <p className="mt-1 text-sm text-secondary">{org.description}</p>
          </div>

          {/* Submissions to review */}
          <section>
            <h2 className="mb-2 text-lg font-semibold text-primary">{t("pendingReview")}</h2>
            {submissions.length === 0 ? (
              <EmptyState title={t("submissions")} />
            ) : (
              <ul className="space-y-3">
                {submissions.map((s) => (
                  <li key={s.id} className="rounded-2xl border border-hairline bg-surface p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-primary">{s.quest?.title}</p>
                        <p className="text-xs text-secondary">
                          @{s.profile?.username} · {new Date(s.submitted_at).toLocaleDateString()} · {t("points")}: +{s.quest?.points_reward}
                        </p>
                      </div>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="mt-2 text-sm text-primary">{s.description}</p>
                    {s.proof_image_url && (
                      <a href={s.proof_image_url} target="_blank" rel="noreferrer" className="mt-2 block overflow-hidden rounded-xl">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.proof_image_url} alt="proof" className="max-h-48 w-full object-cover" />
                      </a>
                    )}
                    {s.status !== "approved" && s.status !== "rejected" && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="impact" disabled={busy} onClick={() => review(s.id, "approved")}>
                          <Check className="h-4 w-4" aria-hidden />
                          {t("approve")}
                        </Button>
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => review(s.id, "needs_revision")}>
                          <Clock className="h-4 w-4" aria-hidden />
                          {t("requestRevision")}
                        </Button>
                        <Button size="sm" variant="danger" disabled={busy} onClick={() => review(s.id, "rejected")}>
                          <X className="h-4 w-4" aria-hidden />
                          {t("reject")}
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Create quest */}
          <form onSubmit={createQuest} className="space-y-3 rounded-3xl border border-hairline bg-surface p-5">
            <h2 className="text-lg font-semibold text-primary">{t("createQuest")}</h2>
            <input required minLength={3} placeholder={t("questTitle")} value={questForm.title} onChange={(e) => setQuestForm({ ...questForm, title: e.target.value })} className={input} />
            <textarea required placeholder={t("questDescription")} value={questForm.description} onChange={(e) => setQuestForm({ ...questForm, description: e.target.value })} className="w-full rounded-xl border border-hairline bg-surface p-3 text-sm" rows={2} />
            <textarea placeholder={t("instructions")} value={questForm.instructions} onChange={(e) => setQuestForm({ ...questForm, instructions: e.target.value })} className="w-full rounded-xl border border-hairline bg-surface p-3 text-sm" rows={2} />
            <textarea placeholder={t("safety")} value={questForm.safety_notes} onChange={(e) => setQuestForm({ ...questForm, safety_notes: e.target.value })} className="w-full rounded-xl border border-hairline bg-surface p-3 text-sm" rows={2} />
            <div className="grid grid-cols-2 gap-3">
              <select value={questForm.category} onChange={(e) => setQuestForm({ ...questForm, category: e.target.value })} className={input} aria-label={t("questCategory")}>
                {["environment", "nature", "culture", "education", "event", "community"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input type="number" min={0} max={150} value={questForm.points_reward} onChange={(e) => setQuestForm({ ...questForm, points_reward: Number(e.target.value) })} className={input} aria-label={t("questReward")} />
            </div>
            <input placeholder={t("questLocation")} value={questForm.location_description} onChange={(e) => setQuestForm({ ...questForm, location_description: e.target.value })} className={input} />
            <fieldset>
              <legend className="mb-1 text-xs font-medium text-secondary">{t("skills")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => {
                  const on = questForm.skill_ids.includes(s.id);
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setQuestForm((f) => ({ ...f, skill_ids: on ? f.skill_ids.filter((x) => x !== s.id) : [...f.skill_ids, s.id] }))}
                      aria-pressed={on}
                      className={`min-h-[32px] rounded-full px-3 text-xs font-medium ${on ? "bg-accent text-white" : "border border-hairline text-primary"}`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <Button type="submit" loading={busy} className="w-full">
              <Plus className="h-4 w-4" aria-hidden />
              {t("publish")}
            </Button>
          </form>

          {/* Create or edit an opportunity (program) */}
          <form onSubmit={saveOpportunity} className="space-y-3 rounded-3xl border border-hairline bg-surface p-5">
            <h2 className="text-lg font-semibold text-primary">{editingOppId ? t("editOpportunity") : t("createOpportunity")}</h2>
            <input required minLength={3} placeholder={t("questTitle")} value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} className={input} />
            <textarea required placeholder={t("questDescription")} value={oppForm.description} onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })} className="w-full rounded-xl border border-hairline bg-surface p-3 text-sm" rows={2} />
            <div className="grid grid-cols-2 gap-3">
              <select value={oppForm.type} onChange={(e) => setOppForm({ ...oppForm, type: e.target.value })} className={input} aria-label="type">
                {["workshop", "training", "mentorship", "event", "program", "internship"].map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
              <select value={oppForm.minimum_level} onChange={(e) => setOppForm({ ...oppForm, minimum_level: e.target.value })} className={input} aria-label="level">
                {["explorer", "contributor", "changemaker", "impact_leader"].map((x) => (
                  <option key={x} value={x}>{t(`level_${x}` as "level_explorer")}</option>
                ))}
              </select>
            </div>
            <input placeholder={t("conditions")} value={oppForm.requirements} onChange={(e) => setOppForm({ ...oppForm, requirements: e.target.value })} className={input} />
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-secondary">
                {t("opportunityDeadline")}
                <input type="date" value={oppForm.deadline} onChange={(e) => setOppForm({ ...oppForm, deadline: e.target.value })} className={`${input} mt-1`} />
              </label>
              <label className="block text-xs font-medium text-secondary">
                {t("opportunityCapacity")}
                <input type="number" min={1} max={10000} value={oppForm.capacity} onChange={(e) => setOppForm({ ...oppForm, capacity: e.target.value })} className={`${input} mt-1`} />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy} className="flex-1">
                <Plus className="h-4 w-4" aria-hidden />
                {editingOppId ? t("saveOpportunity") : t("createOpportunity")}
              </Button>
              {editingOppId && (
                <Button type="button" variant="secondary" onClick={cancelEditOpportunity}>
                  {t("cancel")}
                </Button>
              )}
            </div>
          </form>

          {/* My opportunities: update a need, close/reopen it, manage applicants */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-primary">{t("myOpportunities")}</h2>
            {opportunities.length === 0 ? (
              <EmptyState title={t("noOpportunitiesYet")} />
            ) : (
              opportunities.map((o) => (
                <div key={o.id} className="rounded-3xl border-[3px] border-ink bg-surface p-4 shadow-toy-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-accent">{o.type}</p>
                      <h3 className="text-[15px] font-semibold text-primary">{o.title}</h3>
                      <p className="text-xs text-secondary">
                        {o.deadline ? `${t("deadline")}: ${new Date(o.deadline).toLocaleDateString()}` : t("opportunityPermanent")}
                        {typeof o.capacity === "number" ? ` · ${o.capacity} ${t("opportunityCapacity")}` : ""}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        o.status === "published" ? "bg-impact/10 text-impact" : "bg-canvas text-secondary"
                      }`}
                    >
                      {o.status === "published" ? t("publish") : t("opportunityClosed")}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => startEditOpportunity(o)}>
                      <Pencil className="h-4 w-4" aria-hidden />
                      {t("editOpportunity")}
                    </Button>
                    <Button size="sm" variant={o.status === "closed" ? "impact" : "secondary"} disabled={busy} onClick={() => toggleOpportunity(o)}>
                      <RotateCcw className="h-4 w-4" aria-hidden />
                      {o.status === "closed" ? t("reopenOpportunity") : t("closeOpportunity")}
                    </Button>
                  </div>
                  <div className="mt-3 border-t border-hairline pt-3">
                    <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Users className="h-4 w-4" aria-hidden />
                      {t("applicants")}
                    </p>
                    {!o.applications || o.applications.length === 0 ? (
                      <p className="text-xs text-secondary">{t("noApplicants")}</p>
                    ) : (
                      <ul className="space-y-2">
                        {o.applications.map((a) => (
                          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-primary">{a.profile?.display_name ?? a.profile?.username ?? a.user_id.slice(0, 8)}</p>
                              <p className="text-[11px] text-secondary">{t(`app_${a.status}` as "app_applied")}</p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {a.status !== "accepted" && a.status !== "completed" && (
                                <Button size="sm" variant="impact" disabled={busy} onClick={() => updateApplication(o.id, a.user_id, "accepted")}>
                                  {t("accept")}
                                </Button>
                              )}
                              {a.status === "accepted" && (
                                <Button size="sm" variant="secondary" disabled={busy} onClick={() => updateApplication(o.id, a.user_id, "completed")}>
                                  {t("markCompleted")}
                                </Button>
                              )}
                              {a.status !== "rejected" && a.status !== "completed" && (
                                <Button size="sm" variant="danger" disabled={busy} onClick={() => updateApplication(o.id, a.user_id, "rejected")}>
                                  {t("decline")}
                                </Button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Org quests */}
          <section className="pb-4">
            <h2 className="mb-2 text-lg font-semibold text-primary">{t("activeQuests")}</h2>
            <p className="text-xs text-secondary">
              {quests.filter((q) => q.organization_id === org.id).map((q) => `${q.title} (${q.participants ?? 0} ${t("participants")})`).join(" · ") || "-"}
            </p>
          </section>
        </>
      )}
    </main>
  );
}
