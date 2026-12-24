"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, ShieldX, SearchX, Compass } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { LoadingState } from "@/components/ui/Feedback";

type Verified = {
  code: string;
  type: "impact_record" | "mission_certificate" | "skills_record";
  issued_at: string;
  status: "valid" | "revoked";
  organization_name: string | null;
};

export default function VerifyCertificatePage() {
  const params = useParams<{ certificateId: string }>();
  const { t } = useApp();
  const [cert, setCert] = useState<Verified | null>(null);
  const [state, setState] = useState<"loading" | "valid" | "revoked" | "not_found">("loading");

  useEffect(() => {
    apiFetch<{ certificate: Verified }>(`/api/verify/${encodeURIComponent(params.certificateId)}`)
      .then((res) => {
        setCert(res.certificate);
        setState(res.certificate.status === "valid" ? "valid" : "revoked");
      })
      .catch(() => setState("not_found"));
  }, [params.certificateId]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6 py-10">
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-surface p-6 shadow-sm">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
            <Compass className="h-4 w-4" aria-hidden />
          </span>
          Earthy · {t("verifyTitle")}
        </Link>

        {state === "loading" && <LoadingState label={t("loading")} />}

        {state === "not_found" && (
          <div className="mt-6 flex flex-col items-center gap-2 rounded-2xl bg-canvas p-6 text-center">
            <SearchX className="h-7 w-7 text-secondary" aria-hidden />
            <p className="text-sm font-semibold text-primary">{t("verifyNotFound")}</p>
          </div>
        )}

        {cert && state !== "loading" && state !== "not_found" && (
          <div className="mt-6 space-y-4">
            {state === "valid" ? (
              <div className="flex items-center gap-2 rounded-2xl bg-impact/10 p-4 text-impact">
                <BadgeCheck className="h-6 w-6" aria-hidden />
                <span className="text-sm font-semibold">{t("verifyValid")}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-2xl bg-red-50 p-4 text-red-600">
                <ShieldX className="h-6 w-6" aria-hidden />
                <span className="text-sm font-semibold">{t("verifyRevoked")}</span>
              </div>
            )}
            <dl className="divide-y divide-hairline text-sm">
              <Row label={t("certificateCode")} value={cert.code} mono />
              <Row label={t("documentType")} value={t(`cert_${cert.type}` as "cert_impact_record")} />
              <Row label={t("issuedOn")} value={new Date(cert.issued_at).toLocaleDateString()} />
              {cert.organization_name && <Row label={t("issuedBy")} value={cert.organization_name} />}
            </dl>
            <p className="text-[11px] leading-relaxed text-secondary">
              Only non-personal information is shown. Beneficiary details stay private.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-secondary">{label}</dt>
      <dd className={`text-end font-medium text-primary ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
