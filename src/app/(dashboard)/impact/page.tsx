"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Award, Building2, CheckCircle2, ChevronRight, FileText, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";
import { StatusBadge, SkillTag } from "@/components/ui/Indicators";
import { ImpactProgress, localizedSkill } from "@/components/impact/ImpactProgress";
import { CertificatePreview } from "@/components/impact/CertificatePreview";
import type { Certificate, ImpactSummary, Opportunity, Submission } from "@/types";

type CertType = Certificate["certificate_type"];

export default function ImpactPage() {
  const { t, lang, toast } = useApp();
  const [impact, setImpact] = useState<ImpactSummary | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [certType, setCertType] = useState<CertType>("impact_record");
  const [certSub, setCertSub] = useState("");
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{
        impact: ImpactSummary;
        submissions: Submission[];
        opportunities: Opportunity[];
        certificates: Certificate[];
      }>("/api/impact");
      setImpact(res.impact);
      setSubmissions(res.submissions ?? []);
      setOpportunities(res.opportunities ?? []);
      setCertificates(res.certificates ?? []);
    } catch {
      toast(t("errorGeneric"), "error");
    } finally {
      setLoading(false);
    }
  }, [toast, t]);

  useEffect(() => {
    load();
  }, [load]);

  const approved = useMemo(() => submissions.filter((s) => s.status === "approved"), [submissions]);

  async function generate() {
    setGenerating(true);
    try {
      const res = await apiFetch<{ certificate: Certificate }>("/api/certificates", {
        method: "POST",
        body: JSON.stringify({ type: certType, submission_id: certType === "mission_certificate" ? certSub : undefined }),
      });
      setCertificates((prev) => [res.certificate, ...prev]);
      toast(t("certificateIssued"), "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : t("errorGeneric"), "error");
    } finally {
      setGenerating(false);
    }
  }

  async function apply(opp: Opportunity) {
    setApplying(opp.id);
    try {
      const res = await apiFetch<{ application?: { status?: string } }>(`/api/opportunities/${opp.id}/apply`, { method: "POST" });
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opp.id ? { ...o, application_status: res.application?.status ?? "applied", applicants: (o.applicants ?? 0) + 1 } : o))
      );
      toast(t("apply"), "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : t("errorGeneric"), "error");
    } finally {
      setApplying(null);
    }
  }

  if (loading || !impact) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-5">
        <LoadingState label={t("loading")} />
      </main>
    );
  }

  const stats = [
    { label: t("totalPoints"), value: impact.points, bg: "bg-sun/60" },
    { label: t("validatedMissions"), value: impact.validatedMissions, bg: "bg-mint/25" },
    { label: t("organizationsCount"), value: impact.organizationsCount, bg: "bg-sky/15" },
    { label: t("discoveriesNear"), value: impact.discoveries, bg: "bg-grape/15" },
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pt-5">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">{t("impactTitle")}</h1>
        <p className="mt-1 text-[13px] font-semibold text-secondary">{t("impactIntro")}</p>
      </header>

      <ImpactProgress points={impact.points} />

      <section className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-3xl border-[3px] border-ink p-4 shadow-toy-sm ${s.bg}`}>
            <p className="font-display text-3xl font-bold tracking-tight text-ink">{s.value}</p>
            <p className="mt-0.5 text-xs font-bold text-ink/70">{s.label}</p>
          </div>
        ))}
      </section>

      {/* Skills */}
      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("documentedSkills")}</h2>
        {impact.skills.length ? (
          <div className="flex flex-wrap gap-2">
            {impact.skills.map((s) => (
              <SkillTag key={s.id} label={`${localizedSkill(s, lang)} ✓`} />
            ))}
          </div>
        ) : (
          <EmptyState title={t("noSkills")} />
        )}
        {impact.domains.length > 0 && (
          <p className="mt-3 text-xs text-secondary">
            {t("domainsExplored")}: {impact.domains.map((d) => t(`cat_${d}` as "cat_other")).join(" · ")}
          </p>
        )}
      </section>

      {/* Portfolio contributions */}
      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("portfolio")}</h2>
        {impact.contributions.length ? (
          <ul className="space-y-2">
            {impact.contributions.map((c) => (
              <li key={c.id} className="rounded-3xl border-[3px] border-ink bg-surface shadow-toy-sm p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">{c.quest_title}</p>
                    <p className="text-xs text-secondary">
                      {c.organization_name} · {c.validated_at ? new Date(c.validated_at).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-impact">
                    <CheckCircle2 className="h-4 w-4" aria-hidden />+{c.points}
                  </span>
                </div>
                {c.skills.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.skills.map((s) => (
                      <SkillTag key={s} label={s} />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t("noQuestsYet")} icon={<Award className="h-7 w-7" />} />
        )}
      </section>

      {/* Submissions status */}
      {submissions.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold text-primary">{t("submissions")}</h2>
          <ul className="space-y-2">
            {submissions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-3xl border-[3px] border-ink bg-surface shadow-toy-sm p-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-primary">{s.quest?.title ?? "-"}</p>
                  <p className="text-xs text-secondary">
                    {new Date(s.submitted_at).toLocaleDateString()}
                    {s.review_comment ? ` · ${s.review_comment}` : ""}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Certificates */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
          <FileText className="h-5 w-5 text-accent" aria-hidden />
          {t("generateCertificate")}
        </h2>
        <div className="space-y-3 rounded-3xl border-[3px] border-ink bg-surface shadow-toy-sm p-4">
          <label className="block text-xs font-medium text-secondary">
            {t("certificateType")}
            <select
              value={certType}
              onChange={(e) => setCertType(e.target.value as CertType)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-surface px-3 text-sm text-primary"
            >
              <option value="impact_record">{t("cert_impact_record")}</option>
              <option value="mission_certificate">{t("cert_mission_certificate")}</option>
              <option value="skills_record">{t("cert_skills_record")}</option>
            </select>
          </label>
          {certType === "mission_certificate" && (
            <label className="block text-xs font-medium text-secondary">
              {t("validatedMissions")}
              <select
                value={certSub}
                onChange={(e) => setCertSub(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-surface px-3 text-sm text-primary"
              >
                <option value="">-</option>
                {approved.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.quest?.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button onClick={generate} loading={generating} disabled={certType === "mission_certificate" && !certSub} className="w-full">
            <Sparkles className="h-4 w-4" aria-hidden />
            {t("generateCertificate")}
          </Button>
        </div>
        {certificates.map((c) => (
          <CertificatePreview key={c.id} certificate={c} />
        ))}
      </section>

      {/* Organization space (NGO, trainers, workshop and event hosts) */}
      <Link
        href="/organizations/dashboard"
        className="card-toy flex items-center gap-3 p-4 transition-all hover:bg-sun/20 active:translate-y-[3px] active:shadow-none"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-mint/20">
          <Building2 className="h-5 w-5 text-mint" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-bold text-ink">{t("orgSpaceOpen")}</span>
          <span className="mt-0.5 block text-xs font-semibold leading-snug text-ink/70">{t("orgSpaceDesc")}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-ink/60 rtl:rotate-180" aria-hidden />
      </Link>

      {/* Opportunities */}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">{t("opportunities")}</h2>
        {opportunities.length === 0 ? (
          <EmptyState title={t("noQuestsYet")} />
        ) : (
          opportunities.map((o) => (
            <div key={o.id} className="rounded-3xl border-[3px] border-ink bg-surface shadow-toy-sm p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-accent">{o.type}</p>
                  <h3 className="text-[15px] font-semibold text-primary">{o.title}</h3>
                  <p className="text-xs text-secondary">{o.organization?.name}</p>
                </div>
                {o.application_status ? (
                  <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
                    {t(`app_${o.application_status}` as "app_applied")}
                  </span>
                ) : o.full ? (
                  <span className="rounded-full bg-coral/15 px-2.5 py-1 text-xs font-medium text-coral">{t("full")}</span>
                ) : o.eligible ? (
                  <span className="rounded-full bg-impact/10 px-2.5 py-1 text-xs font-medium text-impact">{t("eligible")}</span>
                ) : (
                  <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-secondary">
                    {t("locked")} {t(`level_${o.minimum_level}` as "level_explorer")}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-primary">{o.description}</p>
              {o.requirements && <p className="mt-1.5 text-xs text-secondary">{o.requirements}</p>}
              <p className="mt-1.5 text-xs text-secondary">
                {o.deadline ? `${t("deadline")}: ${new Date(o.deadline).toLocaleDateString()}` : t("opportunityPermanent")}
                {typeof o.applicants === "number" ? ` · ${o.applicants} ${t("applicants")}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!o.application_status && (
                  <Button size="sm" onClick={() => apply(o)} disabled={!o.eligible || !!o.full} loading={applying === o.id}>
                    {t("apply")}
                    <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                  </Button>
                )}
                {o.apply_url && (
                  <a href={o.apply_url} target="_blank" rel="noreferrer" className="inline-flex min-h-[32px] items-center px-2 text-xs font-medium text-accent hover:underline">
                    ↗
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <div className="pb-4 text-center">
        <Link href="/explore" className="text-sm font-medium text-accent hover:underline">
          {t("questsTitle")} →
        </Link>
      </div>
    </main>
  );
}
