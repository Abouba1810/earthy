"use client";

import { useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import type { Certificate } from "@/types";
import { useApp } from "@/context/AppContext";
import { downloadCertificate } from "@/lib/certificates/pdf";
import { Button } from "@/components/ui/Button";

export function CertificatePreview({ certificate }: { certificate: Certificate }) {
  const { t } = useApp();
  const [busy, setBusy] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const verifyUrl = `${origin}/verify/${certificate.certificate_code}`;
  const snap = (certificate.snapshot ?? {}) as { display_name?: string; username?: string };
  const holderName = snap.display_name?.trim() || snap.username?.trim() || "-";

  async function download() {
    setBusy(true);
    try {
      await downloadCertificate(certificate, verifyUrl);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-accent">
            {t(`cert_${certificate.certificate_type}` as "cert_impact_record")}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-primary">
            {t("certificateHolder")} : {holderName}
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-primary">{certificate.certificate_code}</p>
          <p className="mt-0.5 text-xs text-secondary">
            {t("issuedOn")} {new Date(certificate.issued_at).toLocaleDateString()}
          </p>
        </div>
        {certificate.revoked_at && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600">{t("verifyRevoked")}</span>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={download} loading={busy} disabled={!!certificate.revoked_at}>
          <Download className="h-4 w-4" aria-hidden />
          {t("download")} PDF
        </Button>
        <a
          href={`/verify/${certificate.certificate_code}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-accent hover:bg-accent/5"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden />
          {t("verifyPage")}
        </a>
      </div>
    </div>
  );
}
