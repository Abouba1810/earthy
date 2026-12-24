"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/Feedback";

type AdminData = {
  profiles: { id: string; username: string; display_name: string; role: string; is_minor: boolean; is_suspended: boolean; created_at: string }[];
  organizations: { id: string; name: string; verification_status: string; category: string }[];
  reports: { id: string; content_type: string; content_id: string; reason: string; status: string; created_at: string }[];
  audit: { id: string; action: string; target_type: string | null; target_id: string | null; created_at: string }[];
  certificates: { id: string; certificate_code: string; certificate_type: string; issued_at: string; revoked_at: string | null }[];
  quests: { id: string; title: string; status: string; points_reward: number }[];
  stats: { users: number; discoveries: number; submissions: number };
};

export default function AdminPage() {
  const { t, profile, toast } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<AdminData>("/api/admin"));
    } catch {
      setDenied(true);
    }
  }, []);

  useEffect(() => {
    if (profile) load();
  }, [profile, load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await apiFetch("/api/admin", { method: "POST", body: JSON.stringify(body) });
      toast(t("save"), "success");
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : t("errorGeneric"), "error");
    } finally {
      setBusy(false);
    }
  }

  if (denied) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-5">
        <EmptyState title={t("adminTitle")} description="Admin only." icon={<Shield className="h-7 w-7" />} />
        <div className="mt-4 text-center">
          <Link href="/explore" className="text-sm text-accent hover:underline">
            {t("back")}
          </Link>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-5">
        <LoadingState label={t("loading")} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pt-5">
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-primary">
          <Shield className="h-6 w-6 text-accent" aria-hidden />
          {t("adminTitle")}
        </h1>
        <Link href="/explore" className="text-sm text-accent hover:underline">
          Earthy
        </Link>
      </header>

      <section className="grid grid-cols-3 gap-3">
        <Stat label={t("users")} value={data.stats.users} />
        <Stat label={t("discoveriesNear")} value={data.stats.discoveries} />
        <Stat label={t("submissions")} value={data.stats.submissions} />
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("orgVerification")}</h2>
        <ul className="space-y-2">
          {data.organizations.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-2 rounded-2xl border border-hairline bg-surface p-3.5">
              <div>
                <p className="text-sm font-medium text-primary">{o.name}</p>
                <p className="text-xs text-secondary">{o.category} · {o.verification_status}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="impact" disabled={busy} onClick={() => act({ action: "verify_org", organization_id: o.id, decision: "verified" })}>
                  {t("verify")}
                </Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => act({ action: "verify_org", organization_id: o.id, decision: "rejected" })}>
                  {t("rejectOrg")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("reportsTitle")}</h2>
        {data.reports.length === 0 ? (
          <EmptyState title={t("reportsTitle")} />
        ) : (
          <ul className="space-y-2">
            {data.reports.map((r) => (
              <li key={r.id} className="rounded-2xl border border-hairline bg-surface p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-primary">{r.content_type} · {r.status}</p>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy || r.status !== "open"} onClick={() => act({ action: "resolve_report", report_id: r.id, decision: "resolved" })}>
                      {t("resolve")}
                    </Button>
                    <Button size="sm" variant="secondary" disabled={busy || r.status !== "open"} onClick={() => act({ action: "resolve_report", report_id: r.id, decision: "dismissed" })}>
                      {t("dismiss")}
                    </Button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-secondary">{r.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("users")}</h2>
        <ul className="space-y-2">
          {data.profiles.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-2xl border border-hairline bg-surface p-3.5">
              <div>
                <p className="text-sm font-medium text-primary">{p.display_name} <span className="text-xs text-secondary">@{p.username}</span></p>
                <p className="text-xs text-secondary">{p.role}{p.is_minor ? " · minor" : ""}{p.is_suspended ? " · suspended" : ""}</p>
              </div>
              <Button size="sm" variant={p.is_suspended ? "secondary" : "danger"} disabled={busy} onClick={() => act({ action: "suspend_user", user_id: p.id, suspended: !p.is_suspended })}>
                {p.is_suspended ? t("reactivateUser") : t("suspendUser")}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold text-primary">Certificates</h2>
        <ul className="space-y-2">
          {data.certificates.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 rounded-2xl border border-hairline bg-surface p-3.5">
              <div>
                <p className="font-mono text-sm text-primary">{c.certificate_code}</p>
                <p className="text-xs text-secondary">{c.certificate_type}{c.revoked_at ? " · revoked" : ""}</p>
              </div>
              {!c.revoked_at && (
                <Button size="sm" variant="danger" disabled={busy} onClick={() => act({ action: "revoke_certificate", certificate_id: c.id })}>
                  Revoke
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="pb-4">
        <h2 className="mb-2 text-lg font-semibold text-primary">{t("auditLog")}</h2>
        <ul className="space-y-1.5">
          {data.audit.map((a) => (
            <li key={a.id} className="rounded-xl bg-surface px-3 py-2 text-xs text-secondary">
              <span className="font-medium text-primary">{a.action}</span> · {a.target_type ?? ""} · {new Date(a.created_at).toLocaleString()}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <p className="text-xl font-semibold text-primary">{value}</p>
      <p className="text-[11px] text-secondary">{label}</p>
    </div>
  );
}
