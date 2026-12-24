"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Sparkles, AlertTriangle, RotateCcw } from "lucide-react";
import { BottomSheet } from "@/components/ui/Overlay";
import { Button } from "@/components/ui/Button";
import { useApp } from "@/context/AppContext";
import { apiFetch } from "@/lib/api";
import { fileToDataUrl, newClientId, putLocalDiscovery, type OfflineDiscovery } from "@/lib/offline/db";
import { syncDiscovery } from "@/lib/offline/sync";
import type { DiscoveryCategory, EarthyAnalysis } from "@/types";

type Props = { open: boolean; onClose: () => void; onSaved: () => void };

export function CaptureFlow({ open, onClose, onSaved }: Props) {
  const { t, lang, profile, toast } = useApp();
  const [image, setImage] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [analysis, setAnalysis] = useState<EarthyAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(false);
  const [saving, setSaving] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  function reset() {
    setImage(null);
    setNote("");
    setAnalysis(null);
    setAnalyzing(false);
    setAnalysisError(false);
    setSaving(false);
  }

  function close() {
    reset();
    onClose();
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast(t("errorGeneric"), "error");
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setImage(dataUrl);
      setAnalysis(null);
      setAnalysisError(false);
    } catch {
      toast(t("errorGeneric"), "error");
    }
  }

  async function runAnalysis() {
    if (!image) return;
    setAnalyzing(true);
    setAnalysisError(false);
    try {
      const res = await apiFetch<{ analysis: EarthyAnalysis; fallback: boolean }>("/api/analyze", {
        method: "POST",
        body: JSON.stringify({ image, language: lang, note: note || undefined }),
      });
      setAnalysis(res.analysis);
    } catch {
      setAnalysisError(true);
    } finally {
      setAnalyzing(false);
    }
  }

  async function save() {
    if (!image || !profile) return;
    setSaving(true);
    const a = analysis;
    const item: OfflineDiscovery = {
      client_id: newClientId(),
      user_id: profile.id,
      title: a?.title ?? (note.slice(0, 60) || t("captureTitle")),
      description: a?.description ?? note,
      fun_fact: a?.funFact ?? "",
      category: a?.category ?? "other",
      tags: a?.tags ?? [],
      image,
      share_location: false,
      analysis_status: a ? "done" : "pending",
      confidence: a?.confidence,
      language: lang,
      sync: "pending",
      created_at: new Date().toISOString(),
    };
    // Always store locally first, so nothing is lost if the network drops.
    await putLocalDiscovery(item);
    const ok = await syncDiscovery(item);
    setSaving(false);
    toast(ok ? t("addToJournalDone") : t("savedOffline"), ok ? "success" : "info");
    onSaved();
    close();
  }

  const editable = analysis;

  return (
    <BottomSheet open={open} onClose={close} title={t("captureTitle")}>
      <div className="space-y-4">
        {!image && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => cameraRef.current?.click()}
              className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-sun/40 p-4 font-display text-sm font-semibold text-ink shadow-toy-sm transition-all hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none"
            >
              <Camera className="h-7 w-7 text-ink" aria-hidden />
              {t("takePhoto")}
            </button>
            <button
              onClick={() => galleryRef.current?.click()}
              className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-sky/15 p-4 font-display text-sm font-semibold text-ink shadow-toy-sm transition-all hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none"
            >
              <ImagePlus className="h-7 w-7 text-ink" aria-hidden />
              {t("importImage")}
            </button>
            <input ref={cameraRef} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" onChange={onPick} className="hidden" />
            <input ref={galleryRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPick} className="hidden" />
          </div>
        )}

        {image && (
          <>
            <div className="relative overflow-hidden rounded-2xl border-[3px] border-ink bg-canvas shadow-toy-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="Capture" className="max-h-72 w-full object-cover" />
              <button
                onClick={reset}
                className="absolute end-3 top-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-black/60 px-3 text-xs font-medium text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                {t("retake")}
              </button>
            </div>

            {!analysis && (
              <>
                <div>
                  <label htmlFor="capture-note" className="mb-1 block text-xs font-medium text-secondary">
                    {t("noteLabel")}
                  </label>
                  <input
                    id="capture-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={300}
                    className="min-h-[46px] w-full rounded-2xl border-2 border-ink/15 bg-surface px-3 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                {!analyzing && (
                  <Button onClick={runAnalysis} size="lg" className="w-full">
                    <Sparkles className="h-4 w-4" aria-hidden />
                    {t("analyze")}
                  </Button>
                )}
                {analyzing && (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-sky/10 py-3 font-display text-sm font-semibold text-ink" role="status">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden />
                    {t("analyzing")}
                  </div>
                )}
                {analysisError && (
                  <div className="rounded-2xl border-2 border-ink bg-sun/40 p-3 text-sm font-semibold text-ink" role="alert">
                    <p className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden />
                      {t("analysisFailed")}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button onClick={runAnalysis} size="sm" variant="secondary">
                        {t("retry")}
                      </Button>
                      <Button onClick={save} size="sm" loading={saving}>
                        {t("saveDiscovery")}
                      </Button>
                    </div>
                  </div>
                )}
                <button onClick={save} disabled={saving || analyzing} className="w-full text-center text-xs text-secondary underline disabled:opacity-50">
                  {t("saveDiscovery")}
                </button>
              </>
            )}

            {editable && (
              <div className="space-y-3">
                <div className="rounded-3xl border-[3px] border-ink bg-surface p-4 shadow-toy-sm">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-sky">{t(`cat_${editable.category}` as "cat_other")}</p>
                  <input
                    aria-label={t("questTitle")}
                    value={editable.title}
                    onChange={(e) => setAnalysis({ ...editable, title: e.target.value })}
                    className="mt-1 w-full border-none bg-transparent text-lg font-semibold text-primary focus:outline-none"
                  />
                  <p className="mt-1 text-sm leading-relaxed text-primary">{editable.description}</p>
                  <p className="mt-2 rounded-xl border-2 border-amber/40 bg-sun/20 p-2.5 text-xs leading-relaxed text-ink">
                    <span className="font-bold text-amber">✦ </span>
                    {editable.funFact}
                  </p>
                  {editable.tags.length > 0 && <p className="mt-2 text-xs text-secondary">{editable.tags.map((x) => `#${x}`).join(" ")}</p>}
                  {editable.confidence < 0.6 && (
                    <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber/10 p-2.5 text-xs text-primary">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
                      <span>
                        <strong>{t("uncertainty")} :</strong> {editable.uncertaintyNote || t("lowConfidenceNote")}
                      </span>
                    </p>
                  )}
                </div>
                <Button onClick={save} size="lg" variant="impact" className="w-full" loading={saving}>
                  {t("addToJournal")}
                </Button>
                <p className="text-center text-[11px] text-secondary">{t("privateLocationNote")}</p>
              </div>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
